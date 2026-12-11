// Passo 6: roda a run config pelo MCP do IntelliJ (ou pelo terminal, se o MCP falhar),
// acompanha o log e decide por regra se a aplicação subiu.
import path from 'node:path';
import { shell } from 'electron';
import { paramValue, runConfigName } from '../../../shared/catalog';
import type { PlanStep } from '../../../shared/plan';
import type { RunCommandResponse, RunEvent, RunFailure, RunOutcome } from '../../../shared/run';
import { mavenCommand } from '../execution/actions/ide';
import { mavenCommandLine, mavenInvocation, readRunConfigEnv, runConfigFile } from '../execution/actions/mavenRun';
import { callMcpTool } from '../execution/mcpClient';
import { startProcess, type RunningProcess } from '../execution/process';
import { appendJsonLine, timestampedName } from '../logs';
import { getSetupPlan } from '../plan';
import { getLastFacts } from '../plan/facts';
import { getSelectedProjectPath } from '../project';
import { maskSecrets } from '../secrets';
import { checkComposeApp, composeFileName } from './compose';
import { isLocalUrl, isPortInUse, probeUrl, waitPortFree } from './httpProbe';
import { tailFile } from './logTail';
import { applicationUrl, emptyReadiness, feedLine, NO_DEPLOYMENT_MESSAGE, probeDecision } from './readiness';

const RUN_TIMEOUT_MS = 10 * 60_000;
const CONTEXT_GRACE_MS = 60_000;
const CHECK_INTERVAL_MS = 1_000;
const PORT_FREE_TIMEOUT_MS = 2 * 60_000;
const MCP_START_TIMEOUT_MS = 120_000;
const KEPT_LINES = 2_000;
const LAST_LINES = 40;

type Sink = (event: RunEvent) => void;

let sink: Sink = () => undefined;
let active = false;
let terminal: RunningProcess | null = null;
let lastPort: number | null = null;
let runLines: string[] = [];
let lastOutcome: RunOutcome | null = null;
let logFile = '';

export function setRunEventSink(next: Sink): void {
  sink = next;
}

export function getLastRun(): { outcome: RunOutcome | null; lines: string[] } {
  return { outcome: lastOutcome, lines: runLines };
}

const runConfigStep = (): PlanStep | undefined =>
  getSetupPlan()?.steps.find((s) => s.enabled && s.action === 'ide.createRunConfig');

function emitLine(raw: string): string {
  const line = maskSecrets(raw);
  runLines.push(line);
  if (runLines.length > KEPT_LINES) {
    runLines.shift();
  }
  sink({ type: 'output', line });
  return line;
}

function finish(outcome: RunOutcome): RunOutcome {
  lastOutcome = outcome;
  active = false;
  appendJsonLine(logFile, { outcome: { ...outcome, lastLines: undefined } });
  sink({ type: 'outcome', outcome });
  return outcome;
}

function failure(reason: RunFailure, message: string): RunOutcome {
  const canUseTerminal = paramValue(runConfigStep()?.params ?? [], 'kind') === 'maven';
  return { ok: false, reason, message, lastLines: runLines.slice(-LAST_LINES), canUseTerminal };
}

// Acompanha as linhas até "subiu", "falhou" ou tempo esgotado.
function watch(subscribe: (onLine: (line: string) => void) => () => void, viaTerminal: boolean): Promise<RunOutcome> {
  const state = emptyReadiness();
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const unsubscribe = subscribe((line) => feedLine(state, emitLine(line), Date.now()));
    const timer = setInterval(async () => {
      const elapsed = Date.now() - startedAt;
      const done = (outcome: RunOutcome) => { clearInterval(timer); unsubscribe(); resolve(outcome); };
      if (state.failure) {
        return done(failure('deploy-error', state.failure));
      }
      if (state.exitCode !== null && state.startedAt === null) {
        return done(failure('exited', `O processo terminou com código ${state.exitCode} antes de subir.`));
      }
      if (elapsed > RUN_TIMEOUT_MS) {
        return done(failure('timeout', 'A aplicação não subiu em 10 minutos.'));
      }
      const decision = probeDecision(state, Date.now(), CONTEXT_GRACE_MS);
      if (decision === 'wait') {
        return;
      }
      if (decision === 'no-deployment') {
        return done(failure('deploy-error', NO_DEPLOYMENT_MESSAGE));
      }
      clearInterval(timer);
      lastPort = state.port;
      const url = applicationUrl(state);
      const up = await probeUrl(url, (attempt) => sink({ type: 'probing', url, attempt }));
      unsubscribe();
      resolve(up
        ? { ok: true, url, startedInMs: Date.now() - startedAt, viaTerminal }
        : failure('http-failed', `O servidor iniciou, mas ${url} não respondeu.`));
    }, CHECK_INTERVAL_MS);
  });
}

async function prepare(): Promise<RunCommandResponse> {
  if (active) {
    return { ok: false, message: 'A aplicação já está sendo executada.' };
  }
  active = true;
  runLines = [];
  logFile = timestampedName('run', 'jsonl');
  if (lastPort !== null && (await isPortInUse(lastPort))) {
    sink({ type: 'waiting-port-free', port: lastPort });
    if (!(await waitPortFree(lastPort, PORT_FREE_TIMEOUT_MS))) {
      active = false;
      return { ok: false, message: `A porta ${lastPort} continua ocupada. Pare a aplicação no IntelliJ (Stop).` };
    }
  }
  return { ok: true };
}

function outputPathOf(text: string): string | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === 'object' && parsed !== null && 'fullOutputPath' in parsed && typeof parsed.fullOutputPath === 'string') {
      return parsed.fullOutputPath;
    }
  } catch {
    // Resposta em texto livre: procura o caminho no próprio texto.
  }
  return text.match(/fullOutputPath"?\s*[:=]\s*"?([^"\s,}]+)/)?.[1] ?? null;
}

async function runViaMcp(name: string, projectPath: string): Promise<void> {
  sink({ type: 'waiting-ide-confirm' });
  const started = await callMcpTool('execute_run_configuration', {
    configurationName: name, waitForExit: false, timeout: MCP_START_TIMEOUT_MS, projectPath,
  }, MCP_START_TIMEOUT_MS);
  if (!started.ok) {
    finish(failure('mcp-unavailable', started.message));
    return;
  }
  const outputPath = outputPathOf(started.text);
  const subscribe = (onLine: (line: string) => void) => {
    started.text.split('\n').forEach(onLine);
    return outputPath ? tailFile(outputPath, onLine) : () => undefined;
  };
  finish(await watch(subscribe, false));
}

const composeStep = (): PlanStep | undefined =>
  getSetupPlan()?.steps.find((s) => s.enabled && s.action === 'docker.composeUp');

// Projeto que sobe só pelo docker compose: não há run configuration, confere os containers e a porta.
async function runViaCompose(projectPath: string, fileName: string): Promise<void> {
  const startedAt = Date.now();
  const result = await checkComposeApp(projectPath, fileName, (line) => void emitLine(line));
  finish(result.ok
    ? { ok: true, url: result.url, startedInMs: Date.now() - startedAt, viaTerminal: false, viaCompose: true }
    : failure(result.reason, result.message));
}

export async function startRun(): Promise<RunCommandResponse> {
  const projectPath = getSelectedProjectPath();
  const step = runConfigStep();
  const composeFile = composeFileName(composeStep());
  if (projectPath && !step && composeFile) {
    const prepared = await prepare();
    if (prepared.ok) {
      void runViaCompose(projectPath, composeFile);
    }
    return prepared;
  }
  if (!projectPath || !step) {
    lastOutcome = failure('no-run-config', 'O plano aprovado não criou run configuration. Volte ao passo 4.');
    sink({ type: 'outcome', outcome: lastOutcome });
    return { ok: true };
  }
  const prepared = await prepare();
  if (prepared.ok) {
    void runViaMcp(runConfigName(step.params), projectPath);
  }
  return prepared;
}

// Fallback sem MCP: mesmo goal e módulo pelo terminal; a aplicação fica fora da IDE.
export async function startRunInTerminal(): Promise<RunCommandResponse> {
  const projectPath = getSelectedProjectPath();
  const step = runConfigStep();
  if (!projectPath || paramValue(step?.params ?? [], 'kind') !== 'maven' || !step) {
    return { ok: false, message: 'Rodar pelo terminal só vale para run configuration Maven.' };
  }
  const prepared = await prepare();
  if (!prepared.ok) {
    return prepared;
  }
  const command = mavenCommand(projectPath, true);
  const args = [...command.prefix, '-B', ...mavenCommandLine(mavenInvocation(step.params, getLastFacts()))];
  const env = { ...process.env, ...readRunConfigEnv(path.join(projectPath, runConfigFile(runConfigName(step.params)))) };
  const subscribe = (onLine: (line: string) => void) => {
    terminal = startProcess({ file: command.file, args, cwd: projectPath, env, timeoutMs: 24 * 60 * 60_000, onLine });
    void terminal.done.then((result) => onLine(`Process finished with exit code ${result.exitCode ?? -1}`));
    return () => undefined;
  };
  void watch(subscribe, true).then(finish);
  return { ok: true };
}

export function stopTerminalRun(): RunCommandResponse {
  terminal?.cancel();
  terminal = null;
  return { ok: true };
}

export async function openAppUrl(url: string): Promise<RunCommandResponse> {
  if (!isLocalUrl(url)) {
    return { ok: false, message: 'Só endereços locais (localhost) podem ser abertos.' };
  }
  await shell.openExternal(url);
  return { ok: true };
}
