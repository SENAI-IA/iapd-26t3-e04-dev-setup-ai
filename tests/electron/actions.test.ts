// Testes dos handlers de ação. Arquivos reais numa pasta temporária; processos e MCP simulados
// para conferir os argumentos exatos (sem shell, sem sudo de verdade).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProcessOptions, ProcessResult } from '../../electron/services/execution/process';
import type { ExecContext } from '../../electron/services/execution/actions/types';
import { makeStep } from '../fixtures';

const sim = vi.hoisted(() => ({
  started: [] as Omit<ProcessOptions, 'onLine'>[],
  result: { exitCode: 0, lastLines: [], cancelled: false, timedOut: false, spawnError: null } as ProcessResult,
  quick: (_file: string, _args: string[]) => ({ code: 0 as number | null, output: '' }),
  mcp: vi.fn(),
}));

vi.mock('../../electron/services/execution/process', () => ({
  startProcess: (options: ProcessOptions) => {
    sim.started.push(options);
    sim.result.lastLines.forEach(options.onLine);
    return { done: Promise.resolve(sim.result), cancel: vi.fn() };
  },
  runQuick: async (file: string, args: string[]) => sim.quick(file, args),
}));
vi.mock('../../electron/services/execution/mcpClient', () => ({ callMcpTool: sim.mcp }));
vi.mock('../../electron/services/plan/facts', () => ({ getLocalDefaults: () => ({ databaseUrl: 'postgres://localhost/db' }) }));

const { ACTION_HANDLERS } = await import('../../electron/services/execution/actions');
const { toRunResult } = await import('../../electron/services/execution/actions/types');
const { mavenCommand } = await import('../../electron/services/execution/actions/ide');

let tmp: string;
let ctx: ExecContext & { lines: string[]; confirms: string[]; sudo: string[] };

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'devsetup-test-'));
  const projectPath = path.join(tmp, 'projeto');
  const home = path.join(tmp, 'home');
  fs.mkdirSync(projectPath);
  fs.mkdirSync(home);
  sim.started = [];
  sim.result = { exitCode: 0, lastLines: [], cancelled: false, timedOut: false, spawnError: null };
  sim.quick = () => ({ code: 0, output: '' });
  sim.mcp.mockReset();
  const lines: string[] = [];
  const confirms: string[] = [];
  const sudo: string[] = [];
  ctx = {
    projectPath, home, lines, confirms, sudo,
    output: (line) => lines.push(line),
    trackCancel: () => undefined,
    requestEnv: async (fields) => Object.fromEntries(fields.map((f) => [f.key, f.secret ? 'senha secreta' : 'valor'])),
    requestConfirm: async (instruction) => { confirms.push(instruction); },
    notifySudo: (command) => sudo.push(command),
  };
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

const run = (step: ReturnType<typeof makeStep>) => ACTION_HANDLERS[step.action].run(step, ctx);
const check = (step: ReturnType<typeof makeStep>) => ACTION_HANDLERS[step.action].check!(step, ctx);

describe('toRunResult', () => {
  const base: ProcessResult = { exitCode: 0, lastLines: ['a', 'b', 'c', 'd'], cancelled: false, timedOut: false, spawnError: null };
  it('traduz cada desfecho do processo', () => {
    expect(toRunResult(base)).toEqual({ ok: true });
    expect(toRunResult({ ...base, cancelled: true })).toEqual({ ok: false, message: 'Cancelado pelo dev.' });
    expect(toRunResult({ ...base, timedOut: true })).toEqual({ ok: false, message: 'Tempo limite esgotado.' });
    expect(toRunResult({ ...base, spawnError: 'ENOENT' })).toMatchObject({ message: expect.stringContaining('ENOENT') });
    expect(toRunResult({ ...base, exitCode: 126 }, true)).toEqual({ ok: false, message: 'Autenticação cancelada.' });
    expect(toRunResult({ ...base, exitCode: 1 })).toEqual({ ok: false, message: 'Comando terminou com código 1. b c d' });
  });
});

describe('ações de sistema (pkexec)', () => {
  it('apt e systemctl rodam via pkexec com argumentos separados', async () => {
    await run(makeStep('a', 'apt.update'));
    await run(makeStep('b', 'apt.install', { package: 'git' }));
    await run(makeStep('c', 'service.start', { service: 'docker' }));
    await run(makeStep('d', 'service.stop', { service: 'postgresql' }));
    expect(sim.started.map((s) => [s.file, ...s.args])).toEqual([
      ['pkexec', 'apt-get', 'update'],
      ['pkexec', 'apt-get', 'install', '-y', 'git'],
      ['pkexec', 'systemctl', 'start', 'docker'],
      ['pkexec', 'systemctl', 'stop', 'postgresql'],
    ]);
    expect(ctx.sudo).toHaveLength(4);
  });

  it('verifica pacote, serviço e grupo docker', async () => {
    sim.quick = (file) => ({
      code: 0,
      output: file === 'dpkg-query' ? 'install ok installed' : file === 'systemctl' ? 'active' : `docker:x:999:${os.userInfo().username}`,
    });
    expect(await check(makeStep('b', 'apt.install', { package: 'git' }))).toBe(true);
    expect(await check(makeStep('c', 'service.start', { service: 'docker' }))).toBe(true);
    expect(await check(makeStep('d', 'service.stop', { service: 'docker' }))).toBe(false);
    expect(await check(makeStep('g', 'docker.addUserToGroup'))).toBe(true);
  });

  it('adiciona o usuário ao grupo docker com aviso de novo login', async () => {
    const result = await run(makeStep('g', 'docker.addUserToGroup'));
    expect(sim.started[0].args).toEqual(['usermod', '-aG', 'docker', os.userInfo().username]);
    expect(result).toEqual({ ok: true, note: 'Faça logout e login para o grupo docker valer.' });
  });
});

describe('sdkman', () => {
  it('passa candidato e versão como argumentos posicionais', async () => {
    await run(makeStep('s', 'sdkman.install', { candidate: 'java', version: '21.0.2-tem' }));
    await run(makeStep('d', 'sdkman.setDefault', { candidate: 'java', version: '21.0.2-tem' }));
    expect(sim.started[0].args.slice(2)).toEqual(['_', 'install', 'java', '21.0.2-tem']);
    expect(sim.started[0].stdin).toBe('n\n');
    expect(sim.started[1].args.slice(3)).toEqual(['default', 'java', '21.0.2-tem']);
  });

  it('verifica a pasta instalada e o link current', async () => {
    const install = makeStep('s', 'sdkman.install', { candidate: 'java', version: '21' });
    const setDefault = makeStep('d', 'sdkman.setDefault', { candidate: 'java', version: '21' });
    expect(await check(install)).toBe(false);
    expect(await check(setDefault)).toBe(false);
    const dir = path.join(ctx.home, '.sdkman/candidates/java/21');
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.symlinkSync(dir, path.join(ctx.home, '.sdkman/candidates/java/current'));
    expect(await check(install)).toBe(true);
    expect(await check(setDefault)).toBe(true);
  });
});

describe('env', () => {
  const envFile = () => path.join(ctx.projectPath, '.env');

  it('cria o .env só com as chaves que faltam, com permissão 600 e no .gitignore', async () => {
    fs.writeFileSync(envFile(), 'EXISTENTE=1\n');
    const step = makeStep('e', 'env.createFromExample', { keys: 'EXISTENTE,DATABASE_URL,DB_PASSWORD,inválida-chave' });
    expect(await check(step)).toBe(false);
    expect(await run(step)).toEqual({ ok: true });
    expect(fs.readFileSync(envFile(), 'utf-8')).toBe('EXISTENTE=1\nDATABASE_URL=valor\nDB_PASSWORD="senha secreta"\n');
    expect(fs.statSync(envFile()).mode & 0o777).toBe(0o600);
    expect(fs.readFileSync(path.join(ctx.projectPath, '.gitignore'), 'utf-8')).toContain('.env');
    expect(ctx.lines).toContain('Aviso: .env foi adicionado ao .gitignore do projeto.');
  });

  it('atualiza valores existentes sem duplicar a chave', async () => {
    fs.writeFileSync(envFile(), 'DB_PASSWORD=antiga\nOUTRA=x\n');
    fs.writeFileSync(path.join(ctx.projectPath, '.gitignore'), '.env\n');
    const step = makeStep('u', 'env.updateValues', { keys: 'DB_PASSWORD' });
    expect(await run(step)).toEqual({ ok: true });
    expect(fs.readFileSync(envFile(), 'utf-8')).toBe('OUTRA=x\nDB_PASSWORD="senha secreta"\n');
    expect(await check(step)).toBe(true);
  });
});

describe('maven', () => {
  it('instala o settings.xml com backup do atual', async () => {
    const step = makeStep('m', 'maven.installSettings');
    expect(await run(step)).toMatchObject({ ok: false });
    fs.mkdirSync(path.join(ctx.projectPath, 'docker'));
    fs.writeFileSync(path.join(ctx.projectPath, 'docker/settings.xml'), '<settings><url>https://nexus</url></settings>');
    fs.mkdirSync(path.join(ctx.home, '.m2'));
    fs.writeFileSync(path.join(ctx.home, '.m2/settings.xml'), '<velho/>');
    expect(await check(step)).toBe(false);
    expect(await run(step)).toEqual({ ok: true });
    expect(await check(step)).toBe(true);
    expect(fs.readdirSync(path.join(ctx.home, '.m2')).some((f) => f.startsWith('settings.xml.bak-'))).toBe(true);
    expect(ctx.lines.at(-1)).toContain('https://nexus');
  });

  it('apaga só a pasta do artefato dentro do repositório', async () => {
    const dir = path.join(ctx.home, '.m2/repository/org/acme/lib');
    fs.mkdirSync(dir, { recursive: true });
    const step = makeStep('p', 'maven.purgeArtifact', { artifact: 'org.acme:lib' });
    expect(await check(step)).toBe(false);
    expect(await run(step)).toEqual({ ok: true });
    expect(fs.existsSync(dir)).toBe(false);
    expect(await check(step)).toBe(true);
    expect(await run(makeStep('x', 'maven.purgeArtifact', { artifact: '../x' }))).toMatchObject({ ok: false });
  });

  it('build usa o mvnw quando existe e repassa flags e JAVA_HOME', async () => {
    expect(mavenCommand(ctx.projectPath, true)).toEqual({ file: 'mvn', prefix: [] });
    fs.writeFileSync(path.join(ctx.projectPath, 'mvnw'), '');
    const jdk = path.join(tmp, 'jdk');
    fs.mkdirSync(path.join(jdk, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(jdk, 'bin/java'), '');
    await run(makeStep('b', 'maven.build', { useWrapper: 'true', clean: 'true', forceUpdate: 'true', jdkPath: jdk }));
    expect(sim.started[0].file).toBe('sh');
    expect(sim.started[0].args.slice(1)).toEqual(['-B', '-U', '-DskipTests', 'clean', 'package']);
    expect(sim.started[0].env?.JAVA_HOME).toBe(jdk);
    expect(await run(makeStep('b', 'maven.build', { useWrapper: 'false', jdkPath: '/nao/existe' }))).toMatchObject({ ok: false });
  });
});

describe('docker compose', () => {
  it('só aceita arquivo comum na raiz do projeto', async () => {
    expect(await run(makeStep('c', 'docker.composeUp', { file: '../fora.yml' }))).toMatchObject({ ok: false });
    expect(await check(makeStep('c', 'docker.composeUp', { file: 'nao-existe.yml' }))).toBe(false);
  });

  it('sobe o serviço pedido e explica falta de permissão', async () => {
    fs.writeFileSync(path.join(ctx.projectPath, 'docker-compose.yml'), 'services: {}');
    const step = makeStep('c', 'docker.composeUp', { file: 'docker-compose.yml', service: 'db' });
    expect(await run(step)).toEqual({ ok: true });
    expect(sim.started[0].args.slice(-3)).toEqual(['up', '-d', 'db']);
    sim.result = { ...sim.result, exitCode: 1, lastLines: ['permission denied while trying to connect'] };
    expect(await run(step)).toMatchObject({ ok: false, message: expect.stringContaining('grupo docker') });
  });

  it('verifica se os serviços esperados estão rodando', async () => {
    fs.writeFileSync(path.join(ctx.projectPath, 'docker-compose.yml'), 'services: {}');
    sim.quick = (_file, args) => ({ code: 0, output: args.includes('ps') ? 'db\napp' : 'db\napp' });
    expect(await check(makeStep('c', 'docker.composeUp', { file: 'docker-compose.yml' }))).toBe(true);
    sim.quick = (_file, args) => ({ code: 0, output: args.includes('ps') ? 'db' : 'db\napp' });
    expect(await check(makeStep('c', 'docker.composeUp', { file: 'docker-compose.yml' }))).toBe(false);
  });
});

describe('IntelliJ e passos manuais', () => {
  it('pede confirmação para JDK e passo manual', async () => {
    await run(makeStep('j', 'ide.setProjectJdk', { jdkPath: '/opt/jdk' }));
    await run(makeStep('m', 'manual', { instruction: 'Ligue a VPN' }));
    expect(ctx.confirms).toEqual([expect.stringContaining('/opt/jdk'), 'Ligue a VPN']);
  });

  it('grava a run config Maven pelo MCP', async () => {
    sim.mcp.mockResolvedValue({ ok: true, text: '' });
    const step = makeStep('r', 'ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', module: 'sgn-web' });
    expect(await run(step)).toEqual({ ok: true });
    const [tool, args] = sim.mcp.mock.calls[0];
    expect(tool).toBe('create_new_file');
    expect(args.pathInProject).toBe('.run/DevSetup - wildfly_dev (sgn-web).run.xml');
    expect(args.text).toContain('<option value="-pl" />');
  });

  it('run config WildFly pede o servidor na IDE e repassa falha do MCP', async () => {
    sim.mcp.mockResolvedValue({ ok: false, message: 'MCP fora' });
    const step = makeStep('r', 'ide.createRunConfig', { kind: 'wildfly-local', wildflyPath: '/srv/wildfly-27.0.1.Final' });
    expect(await run(step)).toEqual({ ok: false, message: 'MCP fora' });
    expect(ctx.confirms[0]).toContain('DevSetup wildfly-27.0.1.Final');
  });

  it('verifica se a run config já existe', async () => {
    sim.mcp.mockResolvedValue({ ok: true, text: '["DevSetup - package"]' });
    expect(await check(makeStep('r', 'ide.createRunConfig', { kind: 'maven' }))).toBe(true);
  });
});

describe('wildfly.download', () => {
  afterEach(() => vi.unstubAllGlobals());

  const body = (text: string) => new Response(text, { headers: { 'content-length': String(text.length) } });

  it('confere o SHA-1 antes de extrair', async () => {
    const step = makeStep('w', 'wildfly.download', { version: '27.0.1.Final' });
    expect(await check(step)).toBe(false);
    const sha1 = '9c70ea0d597ea832fa3e40b76becac5674e09360'; // sha1("conteudo")
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('.sha1') ? new Response(`${sha1}  arquivo`) : body('conteudo'))));
    const result = await run(step);
    expect(result).toEqual({ ok: true });
    expect(sim.started[0].file).toBe('tar');
    expect(ctx.lines).toContain('SHA-1 conferido.');
  });

  it('descarta download com SHA-1 diferente ou HTTP de erro', async () => {
    const step = makeStep('w', 'wildfly.download', { version: '27.0.1.Final' });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('.sha1') ? new Response('abc') : body('x'))));
    expect(await run(step)).toMatchObject({ ok: false, message: expect.stringContaining('SHA-1') });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    expect(await run(step)).toMatchObject({ ok: false });
  });
});
