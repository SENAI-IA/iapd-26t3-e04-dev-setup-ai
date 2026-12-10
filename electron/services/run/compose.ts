// Passo 6 para projetos que sobem pelo docker compose (sem run configuration no IntelliJ):
// lista os containers, descobre as portas publicadas e confere por HTTP se a aplicação responde.
import path from 'node:path';
import { paramValue } from '../../../shared/catalog';
import type { PlanStep } from '../../../shared/plan';
import { runQuick } from '../execution/process';
import { probeUrl } from './httpProbe';

const WAIT_TIMEOUT_MS = 3 * 60_000;
const POLL_INTERVAL_MS = 5_000;
const LOG_TAIL_LINES = 40;
// Portas de banco e cache: publicadas pelo compose, mas não são a aplicação.
const NON_HTTP_PORTS = new Set([1433, 1521, 3306, 5432, 5433, 6379, 27017]);

export interface ComposePort { service: string; port: number }
export interface ComposeContainer { service: string; state: string; exitCode: number; ports: number[] }

export type ComposeResult =
  | { ok: true; url: string }
  | { ok: false; reason: 'deploy-error' | 'http-failed' | 'timeout'; message: string };

type Report = (line: string) => void;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

// Aceita as duas saídas do "docker compose ps --format json": um objeto por linha ou um array.
export function parseComposePs(output: string): ComposeContainer[] {
  const entries: unknown[] = [];
  for (const line of output.split('\n').map((l) => l.trim()).filter(Boolean)) {
    try {
      const parsed: unknown = JSON.parse(line);
      entries.push(...(Array.isArray(parsed) ? parsed : [parsed]));
    } catch {
      // Linha que não é JSON (aviso do docker): ignora.
    }
  }
  return entries.filter(isRecord).map((entry) => {
    const publishers = Array.isArray(entry.Publishers) ? entry.Publishers.filter(isRecord) : [];
    const ports = publishers
      .filter((p) => (p.Protocol ?? 'tcp') === 'tcp' && typeof p.PublishedPort === 'number' && p.PublishedPort > 0)
      .map((p) => Number(p.PublishedPort));
    return {
      service: typeof entry.Service === 'string' ? entry.Service : String(entry.Name ?? '?'),
      state: typeof entry.State === 'string' ? entry.State : '',
      exitCode: typeof entry.ExitCode === 'number' ? entry.ExitCode : 0,
      ports: [...new Set(ports)],
    };
  });
}

export function candidatePorts(containers: ComposeContainer[]): ComposePort[] {
  return containers
    .filter((c) => c.state === 'running')
    .flatMap((c) => c.ports.map((port) => ({ service: c.service, port })))
    .filter(({ port }) => !NON_HTTP_PORTS.has(port));
}

export function composeFileName(step: PlanStep | undefined): string | null {
  const name = step ? paramValue(step.params, 'file') : '';
  return name && path.basename(name) === name ? name : null;
}

async function listContainers(projectPath: string, fileName: string): Promise<ComposeContainer[]> {
  const file = path.join(projectPath, fileName);
  const { code, output } = await runQuick('docker', ['compose', '-f', file, 'ps', '--all', '--format', 'json']);
  return code === 0 ? parseComposePs(output) : [];
}

async function reportLogs(projectPath: string, fileName: string, report: Report): Promise<void> {
  const file = path.join(projectPath, fileName);
  const { output } = await runQuick('docker', ['compose', '-f', file, 'logs', '--no-color', '--tail', String(LOG_TAIL_LINES)], 15_000);
  output.split('\n').forEach(report);
}

export async function checkComposeApp(projectPath: string, fileName: string, report: Report): Promise<ComposeResult> {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let lastCount = -1;
  while (Date.now() < deadline) {
    const containers = await listContainers(projectPath, fileName);
    if (containers.length !== lastCount) {
      lastCount = containers.length;
      containers.forEach((c) => report(`[compose] ${c.service}: ${c.state || 'sem estado'}${c.ports.length ? ` (portas ${c.ports.join(', ')})` : ''}`));
    }
    const crashed = containers.find((c) => c.state === 'exited' && c.exitCode !== 0);
    if (crashed) {
      await reportLogs(projectPath, fileName, report);
      return { ok: false, reason: 'deploy-error', message: `O serviço "${crashed.service}" do compose terminou com código ${crashed.exitCode}.` };
    }
    if (containers.length === 0) {
      return { ok: false, reason: 'deploy-error', message: `Nenhum container de ${fileName} está rodando. Execute o passo 5 de novo.` };
    }
    for (const { service, port } of candidatePorts(containers)) {
      const url = `http://localhost:${port}/`;
      if (await probeUrl(url, () => undefined, 1)) {
        report(`[compose] ${service} respondeu em ${url}`);
        return { ok: true, url };
      }
    }
    await sleep(POLL_INTERVAL_MS);
  }
  await reportLogs(projectPath, fileName, report);
  const ports = candidatePorts(await listContainers(projectPath, fileName));
  return ports.length === 0
    ? { ok: false, reason: 'http-failed', message: 'Os containers estão de pé, mas nenhum publica porta HTTP para a aplicação.' }
    : { ok: false, reason: 'timeout', message: `Os containers subiram, mas a aplicação não respondeu em ${ports.map((p) => `localhost:${p.port}`).join(', ')}.` };
}
