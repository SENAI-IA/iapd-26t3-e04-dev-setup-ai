// Testes do passo 6 (rodar a aplicação): sonda HTTP, leitura do log, docker compose e o orquestrador
// via MCP, terminal e compose. MCP, processo e sonda HTTP simulados no orquestrador.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApprovedPlan } from '../../shared/plan';
import type { RunEvent } from '../../shared/run';
import type { ProjectFacts } from '../../shared/project';
import { makeFacts, makeStep, PROJECT_PATH } from '../fixtures';

describe('httpProbe (rede real em localhost)', async () => {
  const { isLocalUrl, isPortInUse, probeUrl, waitPortFree } = await import('../../electron/services/run/httpProbe');

  it('só aceita http em localhost', () => {
    expect(isLocalUrl('http://localhost:8080/app')).toBe(true);
    expect(isLocalUrl('http://127.0.0.1/')).toBe(true);
    expect(isLocalUrl('https://localhost/')).toBe(false);
    expect(isLocalUrl('http://exemplo.com/')).toBe(false);
    expect(isLocalUrl('não é url')).toBe(false);
  });

  it('considera no ar status abaixo de 500 e detecta porta ocupada', async () => {
    let status = 302;
    const server = http.createServer((_req, res) => { res.statusCode = status; res.end(); });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const attempts: number[] = [];
    expect(await probeUrl(`http://127.0.0.1:${port}/`, (n) => attempts.push(n), 1)).toBe(true);
    status = 500;
    expect(await probeUrl(`http://127.0.0.1:${port}/`, () => undefined, 1)).toBe(false);
    expect(await probeUrl('http://exemplo.com/', () => undefined, 1)).toBe(false);
    expect(await isPortInUse(port)).toBe(true);
    await new Promise((resolve) => server.close(resolve));
    expect(await isPortInUse(port)).toBe(false);
    expect(await waitPortFree(port, 1_000)).toBe(true);
    expect(await probeUrl(`http://127.0.0.1:${port}/`, () => undefined, 1)).toBe(false);
    expect(attempts).toEqual([1]);
  });
});

describe('logTail', async () => {
  const { tailFile } = await import('../../electron/services/run/logTail');

  it('lê só as linhas novas do arquivo enquanto ele cresce', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'devsetup-tail-')), 'out.log');
    const lines: string[] = [];
    const stop = tailFile(file, (line) => lines.push(line));
    await new Promise((resolve) => setTimeout(resolve, 550));
    fs.writeFileSync(file, 'um\ndois\ntrês-parcial');
    await new Promise((resolve) => setTimeout(resolve, 550));
    fs.appendFileSync(file, '\nquatro\n');
    await new Promise((resolve) => setTimeout(resolve, 550));
    stop();
    expect(lines).toEqual(['um', 'dois', 'três-parcial', 'quatro']);
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  });
});

const sim = vi.hoisted(() => ({
  quick: vi.fn(),
  probe: vi.fn(),
  portInUse: vi.fn(async () => false),
  mcp: vi.fn(),
  setupPlan: null as ApprovedPlan | null,
  processLines: [] as string[],
  exitCode: 0,
  openExternal: vi.fn(),
  started: [] as { file: string; args: string[]; env?: NodeJS.ProcessEnv }[],
  facts: null as ProjectFacts | null,
  projectPath: '/home/dev/projeto',
}));

vi.mock('electron', () => ({ shell: { openExternal: sim.openExternal } }));
vi.mock('../../electron/services/logs', () => ({ appendJsonLine: vi.fn(), timestampedName: () => 'run.jsonl' }));
vi.mock('../../electron/services/plan', () => ({ getSetupPlan: () => sim.setupPlan }));
vi.mock('../../electron/services/project', () => ({ getSelectedProjectPath: () => sim.projectPath }));
vi.mock('../../electron/services/execution/mcpClient', () => ({ callMcpTool: sim.mcp }));
vi.mock('../../electron/services/plan/facts', () => ({ getLastFacts: () => sim.facts, getLocalDefaults: () => ({ databaseUrl: null }) }));

describe('checkComposeApp', async () => {
  vi.doMock('../../electron/services/execution/process', () => ({ runQuick: sim.quick }));
  vi.doMock('../../electron/services/run/httpProbe', () => ({ probeUrl: sim.probe }));
  vi.resetModules();
  const { checkComposeApp } = await import('../../electron/services/run/compose');
  const ps = (...containers: object[]) => ({ code: 0, output: containers.map((c) => JSON.stringify(c)).join('\n') });

  beforeEach(() => {
    sim.quick.mockReset();
    sim.probe.mockReset();
  });

  it('encontra a porta HTTP da aplicação', async () => {
    sim.quick.mockResolvedValue(ps({ Service: 'app', State: 'running', Publishers: [{ PublishedPort: 8080 }] }));
    sim.probe.mockResolvedValue(true);
    const report: string[] = [];
    expect(await checkComposeApp('/p', 'docker-compose.yml', (l) => report.push(l))).toEqual({ ok: true, url: 'http://localhost:8080/' });
    expect(report).toContain('[compose] app: running (portas 8080)');
  });

  it('falha quando um container terminou com erro ou não há containers', async () => {
    sim.quick.mockImplementation(async (_f: string, args: string[]) => (args.includes('logs') ? { code: 0, output: 'erro no log' } : ps({ Service: 'app', State: 'exited', ExitCode: 1 })));
    const report: string[] = [];
    expect(await checkComposeApp('/p', 'c.yml', (l) => report.push(l))).toMatchObject({ ok: false, reason: 'deploy-error' });
    expect(report).toContain('erro no log');
    sim.quick.mockResolvedValue({ code: 1, output: '' });
    expect(await checkComposeApp('/p', 'c.yml', () => undefined)).toMatchObject({ ok: false, reason: 'deploy-error' });
  });

  it('desiste depois do tempo limite', async () => {
    vi.useFakeTimers();
    sim.quick.mockResolvedValue(ps({ Service: 'db', State: 'running', Publishers: [{ PublishedPort: 5432 }] }));
    const pending = checkComposeApp('/p', 'c.yml', () => undefined);
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(await pending).toMatchObject({ ok: false, reason: 'http-failed' });
    sim.quick.mockResolvedValue(ps({ Service: 'app', State: 'running', Publishers: [{ PublishedPort: 8080 }] }));
    sim.probe.mockResolvedValue(false);
    const second = checkComposeApp('/p', 'c.yml', () => undefined);
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(await second).toMatchObject({ ok: false, reason: 'timeout' });
    vi.useRealTimers();
  });
});

describe('run (orquestrador do passo 6)', async () => {
  vi.doMock('../../electron/services/execution/process', () => ({
    runQuick: sim.quick,
    startProcess: (options: { file: string; args: string[]; env?: NodeJS.ProcessEnv }) => {
      sim.started.push(options);
      let resolveDone: (value: unknown) => void = () => undefined;
      const done = new Promise((resolve) => { resolveDone = resolve; });
      return {
        done: done.then(() => ({ exitCode: sim.exitCode })),
        cancel: vi.fn(() => resolveDone(undefined)),
        emit: resolveDone,
      };
    },
  }));
  vi.doMock('../../electron/services/run/httpProbe', () => ({
    isLocalUrl: (url: string) => url.startsWith('http://localhost'),
    isPortInUse: sim.portInUse,
    probeUrl: sim.probe,
    waitPortFree: vi.fn(async () => false),
  }));
  vi.doMock('../../electron/services/run/logTail', () => ({
    tailFile: (_file: string, onLine: (line: string) => void) => { sim.processLines.forEach(onLine); return () => undefined; },
  }));
  vi.doMock('../../electron/services/run/compose', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    checkComposeApp: vi.fn(async () => ({ ok: true, url: 'http://localhost:8080/' })),
  }));

  let run: typeof import('../../electron/services/run');
  let events: RunEvent[];

  const setPlan = (...steps: ReturnType<typeof makeStep>[]) => {
    sim.setupPlan = { id: 'p', basedOn: 'b', kind: 'setup', steps };
  };
  const outcome = () => events.find((e) => e.type === 'outcome');

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    run = await import('../../electron/services/run');
    events = [];
    run.setRunEventSink((e) => events.push(e));
    sim.mcp.mockReset();
    sim.probe.mockReset();
    sim.portInUse.mockResolvedValue(false);
    sim.processLines = [];
    sim.started = [];
    sim.facts = null;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sem run config nem compose, avisa para voltar ao passo 4', async () => {
    setPlan(makeStep('a', 'apt.update'));
    expect(await run.startRun()).toEqual({ ok: true });
    expect(outcome()).toMatchObject({ outcome: { ok: false, reason: 'no-run-config' } });
    expect(await run.startRunInTerminal()).toMatchObject({ ok: false });
  });

  it('roda via MCP, lê o log e confere a URL da aplicação', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', module: 'sgn-web' }));
    sim.mcp.mockResolvedValue({ ok: true, text: JSON.stringify({ fullOutputPath: '/tmp/out.log' }) });
    sim.processLines = ['password=abc', "WFLYUT0021: Registered web context: '/sgn'", 'WFLYSRV0025: started'];
    sim.probe.mockResolvedValue(true);
    expect(await run.startRun()).toEqual({ ok: true });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sim.mcp).toHaveBeenCalledWith('execute_run_configuration', expect.objectContaining({ configurationName: 'DevSetup - wildfly:dev (sgn-web)' }), 120_000);
    expect(events).toContainEqual({ type: 'output', line: 'password=<mascarado>' });
    expect(outcome()).toMatchObject({ outcome: { ok: true, url: 'http://localhost:8080/sgn', viaTerminal: false } });
    expect(run.getLastRun().lines).toContain('WFLYSRV0025: started');
  });

  it('MCP indisponível e falha de implantação viram motivo de falha', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }));
    sim.mcp.mockResolvedValue({ ok: false, message: 'MCP fora' });
    await run.startRun();
    await vi.advanceTimersByTimeAsync(10);
    expect(outcome()).toMatchObject({ outcome: { ok: false, reason: 'mcp-unavailable', canUseTerminal: true } });

    events = [];
    sim.mcp.mockResolvedValue({ ok: true, text: 'fullOutputPath: /tmp/x.log\nWFLYSRV0026: erros' });
    await run.startRun();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(outcome()).toMatchObject({ outcome: { ok: false, reason: 'deploy-error' } });
  });

  it('processo que termina antes de subir e servidor que não responde', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }));
    sim.mcp.mockResolvedValue({ ok: true, text: 'Process finished with exit code 1' });
    await run.startRun();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(outcome()).toMatchObject({ outcome: { reason: 'exited' } });

    events = [];
    sim.mcp.mockResolvedValue({ ok: true, text: 'Started App in 2.1 seconds' });
    sim.probe.mockResolvedValue(false);
    await run.startRun();
    await vi.advanceTimersByTimeAsync(62_000);
    expect(outcome()).toMatchObject({ outcome: { reason: 'http-failed' } });
  });

  it('esgota o tempo quando a aplicação não sobe', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }));
    sim.mcp.mockResolvedValue({ ok: true, text: '' });
    await run.startRun();
    await vi.advanceTimersByTimeAsync(10 * 60_000 + 2_000);
    expect(outcome()).toMatchObject({ outcome: { reason: 'timeout' } });
  });

  it('não roda duas vezes ao mesmo tempo e espera a porta da execução anterior', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }));
    sim.mcp.mockReturnValue(new Promise(() => undefined));
    await run.startRun();
    expect(await run.startRun()).toMatchObject({ ok: false, message: 'A aplicação já está sendo executada.' });
  });

  it('pelo terminal, usa o mesmo goal e módulo e pode parar', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'spring-boot:run', module: 'api' }));
    expect(await run.startRunInTerminal()).toEqual({ ok: true });
    await vi.advanceTimersByTimeAsync(10);
    expect(run.stopTerminalRun()).toEqual({ ok: true });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(outcome()).toMatchObject({ outcome: { ok: false, reason: 'exited' } });
  });

  it('pelo terminal, roda a mesma linha da run config: plugin pelas coordenadas, WildFly local e env gravada', async () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'devsetup-run-'));
    fs.mkdirSync(path.join(project, '.run'));
    fs.writeFileSync(path.join(project, '.run', 'DevSetup - wildfly_dev.run.xml'),
      '<option name="environmentProperties">\n<map>\n<entry key="DB_PASSWORD" value="a&amp;b" />\n</map>\n</option>');
    sim.projectPath = project;
    sim.facts = makeFacts({ pom: { ...makeFacts().pom, modules: [], plugins: [] } });
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', wildflyPath: '/srv/wf42' }));
    expect(await run.startRunInTerminal()).toEqual({ ok: true });
    await vi.advanceTimersByTimeAsync(10);
    expect(sim.started[0].args).toEqual(['-B', 'clean', 'org.wildfly.plugins:wildfly-maven-plugin:5.1.5.Final:dev', '-Djboss-as.home=/srv/wf42']);
    expect(sim.started[0].env?.DB_PASSWORD).toBe('a&b');
    run.stopTerminalRun();
    sim.projectPath = PROJECT_PATH;
    fs.rmSync(project, { recursive: true, force: true });
  });

  it('goal que só compila falha na hora, e WildFly sem a aplicação não conta como no ar', async () => {
    setPlan(makeStep('rc', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }));
    sim.mcp.mockResolvedValue({ ok: true, text: '[INFO] BUILD SUCCESS' });
    await run.startRun();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(outcome()).toMatchObject({ outcome: { ok: false, reason: 'deploy-error', message: expect.stringContaining('só compila') } });

    events = [];
    sim.mcp.mockResolvedValue({ ok: true, text: 'WFLYSRV0025: WildFly started' });
    sim.probe.mockResolvedValue(true);
    await run.startRun();
    await vi.advanceTimersByTimeAsync(62_000);
    expect(outcome()).toMatchObject({ outcome: { ok: false, message: expect.stringContaining('não foi implantada') } });
    expect(sim.probe).not.toHaveBeenCalled();
  });

  it('projeto só com docker compose usa os containers', async () => {
    setPlan(makeStep('up', 'docker.composeUp', { file: 'docker-compose.yml' }));
    await run.startRun();
    await vi.advanceTimersByTimeAsync(10);
    expect(outcome()).toMatchObject({ outcome: { ok: true, viaCompose: true } });
  });

  it('só abre URL local no navegador', async () => {
    expect(await run.openAppUrl('http://exemplo.com')).toMatchObject({ ok: false });
    expect(await run.openAppUrl('http://localhost:8080/')).toEqual({ ok: true });
    expect(sim.openExternal).toHaveBeenCalledWith('http://localhost:8080/');
  });
});
