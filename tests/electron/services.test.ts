// Testes dos services do main que usam Electron e scripts Python: configurações de IA, logs,
// projeto, varredura, IntelliJ, plano (passo 4) e correção (passos 5 e 7). Electron, execFile e fetch simulados.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFacts, makeIde, makeScan } from '../fixtures';

const env = vi.hoisted(() => {
  const nodeFs = require('node:fs') as typeof import('node:fs');
  const nodeOs = require('node:os') as typeof import('node:os');
  const nodePath = require('node:path') as typeof import('node:path');
  const userData = nodeFs.mkdtempSync(nodePath.join(nodeOs.tmpdir(), 'devsetup-userdata-'));
  return {
    userData,
    projectPath: '',
    secure: true,
    python: {} as Record<string, { error?: { code?: string; killed?: boolean }; stdout?: string; stderr?: string }>,
    sdkList: ' Temurin | | 21.0.2 | tem | | 21.0.2-tem\n',
    openPath: vi.fn(),
    openExternal: vi.fn(),
    spawn: vi.fn(() => ({ unref: vi.fn() })),
    mcp: vi.fn(async (..._args: unknown[]) => ({ ok: true, text: '{"modules":[]}' }) as { ok: boolean; text?: string; message?: string }),
  };
});

vi.mock('../../electron/services/execution/mcpClient', () => ({ callMcpTool: env.mcp }));

vi.mock('electron', () => ({
  app: { getPath: () => env.userData, getAppPath: () => '/app/app.asar' },
  safeStorage: {
    isEncryptionAvailable: () => env.secure,
    getSelectedStorageBackend: () => (env.secure ? 'gnome_libsecret' : 'basic_text'),
    encryptString: (text: string) => Buffer.from(`enc:${text}`),
    decryptString: (buffer: Buffer) => {
      const text = buffer.toString();
      if (!text.startsWith('enc:')) {
        throw new Error('corrompido');
      }
      return text.slice(4);
    },
  },
  dialog: { showOpenDialog: async () => (env.projectPath ? { canceled: false, filePaths: [env.projectPath] } : { canceled: true, filePaths: [] }) },
  shell: { openPath: env.openPath, openExternal: env.openExternal },
}));

vi.mock('node:child_process', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:child_process')>();
  type Callback = (error: Error | null, stdout: string, stderr: string) => void;
  return {
    ...original,
    spawn: env.spawn,
    execFile: (file: string, args: string[], _options: unknown, callback: Callback) => {
      if (file === 'bash') {
        callback(null, env.sdkList, '');
        return;
      }
      const script = path.basename(args[0]);
      const reply = env.python[script] ?? { stdout: '{}' };
      const error = reply.error ? Object.assign(new Error('falhou'), reply.error) : null;
      callback(error, reply.stdout ?? '', reply.stderr ?? '');
    },
  };
});

const aiSettings = await import('../../electron/services/aiSettings');
const logs = await import('../../electron/services/logs');
const project = await import('../../electron/services/project');
const python = await import('../../electron/services/python');
const scan = await import('../../electron/services/scan');
const ide = await import('../../electron/services/ide');
const facts = await import('../../electron/services/plan/facts');
const plan = await import('../../electron/services/plan');
const runner = await import('../../electron/services/execution/runner');
const fix = await import('../../electron/services/fix');
const stepFix = await import('../../electron/services/fix/stepFix');

const projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'devsetup-projeto-'));
fs.writeFileSync(path.join(projectPath, 'pom.xml'), '<project/>');

const ok = (data: unknown) => ({ stdout: JSON.stringify(data) });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function aiReply(content: unknown) {
  return vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(content) } }] }) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(() => {
  fs.rmSync(env.userData, { recursive: true, force: true });
  fs.rmSync(projectPath, { recursive: true, force: true });
});

describe('aiSettings', () => {
  beforeEach(() => {
    fs.rmSync(path.join(env.userData, 'settings.json'), { force: true });
    env.secure = true;
    delete process.env.GEMINI_API_KEY;
  });

  it('sem arquivo, usa o provedor padrão e não tem chave', () => {
    expect(aiSettings.getPublicSettings()).toEqual({ providerId: 'gemini', model: '', hasKey: false, keyStorage: null });
    expect(aiSettings.getSettingsWithKey()).toBeNull();
  });

  it('usa a chave do .env quando o dev não informou nenhuma', () => {
    process.env.GEMINI_API_KEY = 'chave-env';
    expect(aiSettings.getPublicSettings()).toMatchObject({ hasKey: true, keyStorage: 'ambiente' });
    expect(aiSettings.getSettingsWithKey()).toEqual({ providerId: 'gemini', model: '', apiKey: 'chave-env' });
  });

  it('guarda a chave cifrada no cofre e nunca em texto puro', () => {
    const saved = aiSettings.saveSettings({ providerId: 'claude', model: ' claude-x ', apiKey: ' minha-chave ' });
    expect(saved).toEqual({ providerId: 'claude', model: 'claude-x', hasKey: true, keyStorage: 'cofre' });
    const file = fs.readFileSync(path.join(env.userData, 'settings.json'), 'utf-8');
    expect(file).not.toContain('minha-chave');
    expect(aiSettings.getSettingsWithKey()).toEqual({ providerId: 'claude', model: 'claude-x', apiKey: 'minha-chave' });
    aiSettings.saveSettings({ providerId: 'claude', model: 'claude-y' });
    expect(aiSettings.getSettingsWithKey()?.apiKey).toBe('minha-chave');
  });

  it('sem cofre seguro, mantém a chave só na sessão', () => {
    env.secure = false;
    expect(aiSettings.saveSettings({ providerId: 'openai', model: '', apiKey: 'sk-1' })).toMatchObject({ keyStorage: 'sessao' });
    expect(fs.readFileSync(path.join(env.userData, 'settings.json'), 'utf-8')).not.toContain('sk-1');
  });

  it('ignora arquivo corrompido e chave que não decifra', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fs.writeFileSync(path.join(env.userData, 'settings.json'), JSON.stringify({ providerId: 'xx', encryptedKeys: { gemini: Buffer.from('lixo').toString('base64'), outro: 'x' } }));
    expect(aiSettings.getPublicSettings()).toMatchObject({ providerId: 'gemini', hasKey: false });
    fs.writeFileSync(path.join(env.userData, 'settings.json'), 'não é json');
    expect(aiSettings.getPublicSettings().providerId).toBe('gemini');
  });

  it('valida a entrada vinda da tela', () => {
    expect(aiSettings.isValidSettingsInput({ providerId: 'gemini', model: '' })).toBe(true);
    expect(aiSettings.isValidSettingsInput({ providerId: 'outro', model: '' })).toBe(false);
    expect(aiSettings.isValidSettingsInput({ providerId: 'gemini', model: '', apiKey: 1 })).toBe(false);
  });
});

describe('logs', () => {
  it('grava JSON e JSONL na pasta de logs e abre a pasta', async () => {
    logs.writeJsonLog('teste', { a: 1 });
    logs.appendJsonLine('linhas.jsonl', { b: 2 });
    const files = fs.readdirSync(logs.logsDir());
    expect(files.some((f) => /^teste-.*\.json$/.test(f))).toBe(true);
    expect(fs.readFileSync(path.join(logs.logsDir(), 'linhas.jsonl'), 'utf-8')).toContain('"b":2');
    await logs.openLogsFolder();
    expect(env.openPath).toHaveBeenCalledWith(logs.logsDir());
  });
});

describe('scripts Python', () => {
  it('traduz falta do Python, tempo esgotado, falha e saída inválida', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const options = { timeoutMs: 2_000, label: 'A varredura' };
    env.python['x.py'] = { error: { code: 'ENOENT' } };
    expect(await python.runPythonScript('x.py', [], options)).toMatchObject({ error: 'python-missing' });
    env.python['x.py'] = { error: { killed: true } };
    expect(await python.runPythonScript('x.py', [], options)).toMatchObject({ error: 'timeout', message: 'A varredura demorou mais de 2 s. Tente novamente.' });
    env.python['x.py'] = { error: {}, stderr: 'Traceback\nValueError: x' };
    expect(await python.runPythonScript('x.py', [], options)).toMatchObject({ error: 'failed', message: 'A varredura falhou. ValueError: x' });
    env.python['x.py'] = { stdout: 'oi' };
    expect(await python.runPythonScript('x.py', [], options)).toMatchObject({ error: 'invalid-output' });
  });

  it('varredura guarda só resultado que segue o contrato', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    env.python['scan.py'] = ok({ errado: true });
    expect(await scan.runScan()).toMatchObject({ ok: false, error: 'invalid-output' });
    expect(scan.getLastScan()).toBeNull();
    env.python['scan.py'] = { error: { code: 'ENOENT' } };
    expect(await scan.runScan()).toMatchObject({ ok: false, error: 'python-missing' });
  });
});

describe('fluxo do main: projeto → IntelliJ → varredura → plano → execução → correção', () => {
  it('sem projeto, os passos seguintes pedem o passo 1', async () => {
    expect(await project.pickProject()).toBeNull();
    expect(await ide.checkIde()).toMatchObject({ error: 'no-project' });
    expect(ide.openProjectInIde()).toMatchObject({ error: 'no-project' });
    expect(await facts.readProjectFacts()).toMatchObject({ error: 'missing-context' });
    expect(await plan.generatePlan()).toMatchObject({ ok: false });
    expect(plan.currentBasis()).toBeNull();
  });

  it('seleciona o projeto e detecta o pom.xml', async () => {
    env.projectPath = projectPath;
    expect(await project.pickProject()).toEqual({ path: projectPath, name: path.basename(projectPath), isMaven: true });
    expect(project.getSelectedProjectPath()).toBe(projectPath);
    expect(project.inspectProject(os.tmpdir()).isMaven).toBe(false);
  });

  it('verifica o IntelliJ e abre o projeto com o launcher guardado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    env.python['ide_check.py'] = ok({ bad: 1 });
    expect(await ide.checkIde()).toMatchObject({ error: 'invalid-output' });
    expect(ide.openProjectInIde()).toMatchObject({ error: 'not-installed' });
    const launcher = path.join(projectPath, 'idea.sh');
    fs.writeFileSync(launcher, '');
    env.python['ide_check.py'] = ok(makeIde({ projectPath, installed: { ...makeIde().installed!, launcher } }));
    expect(await ide.checkIde()).toMatchObject({ ok: true });
    expect(ide.openProjectInIde()).toEqual({ ok: true });
    expect(env.spawn).toHaveBeenCalledWith(launcher, [projectPath], expect.anything());
    env.spawn.mockImplementationOnce(() => { throw new Error('x'); });
    expect(ide.openProjectInIde()).toMatchObject({ error: 'launch-failed' });
  });

  it('com o MCP ativo, a IDE decide se o projeto está aberto (o recentProjects.xml pode estar velho)', async () => {
    env.python['ide_check.py'] = ok(makeIde({ projectPath, projectOpen: true }));
    env.mcp.mockResolvedValueOnce({ ok: false, message: 'doesn\'t correspond to any open project' });
    expect(await ide.checkIde()).toMatchObject({ ok: true, data: { projectOpen: false } });
    expect(env.mcp).toHaveBeenLastCalledWith('get_project_modules', { projectPath }, expect.any(Number));

    env.python['ide_check.py'] = ok(makeIde({ projectPath, projectOpen: false }));
    expect(await ide.checkIde()).toMatchObject({ ok: true, data: { projectOpen: true } });

    env.mcp.mockClear();
    env.python['ide_check.py'] = ok(makeIde({ projectPath, projectOpen: true, mcp: 'inactive', mcpUrl: null }));
    expect(await ide.checkIde()).toMatchObject({ ok: true, data: { projectOpen: true } });
    expect(env.mcp).not.toHaveBeenCalled();
  });

  it('gera o plano depois do consentimento e aprova só os passos marcados', async () => {
    env.python['scan.py'] = ok(makeScan());
    env.python['project_reader.py'] = ok({ facts: makeFacts({ projectPath }), localDefaults: { databaseUrl: 'postgres://localhost/db' } });
    expect(await scan.runScan()).toMatchObject({ ok: true });
    fs.rmSync(path.join(env.userData, 'settings.json'), { force: true });
    expect(await plan.generatePlan()).toMatchObject({ error: 'no-settings' });

    const preview = await plan.previewPlanPayload();
    expect(preview.ok && preview.preview.providerLabel).toBe('Google Gemini');
    expect(facts.getLocalDefaults().databaseUrl).toBe('postgres://localhost/db');
    expect(facts.getLastFacts()?.projectPath).toBe(projectPath);

    aiSettings.saveSettings({ providerId: 'gemini', model: '', apiKey: 'k' });
    vi.stubGlobal('fetch', aiReply({
      steps: [
        { action: 'apt.update', params: [], title: 'Atualizar apt', reason: 'r' },
        { action: 'manual', params: [{ name: 'instruction', value: 'Ligue a VPN' }], title: 'VPN', reason: 'r' },
      ],
      alreadyOk: [], warnings: [],
    }));
    const generated = await plan.generatePlan();
    expect(generated.ok).toBe(true);
    if (!generated.ok) {
      return;
    }
    expect(generated.plan.steps.map((s) => s.id)).toEqual(['setup-1', 'setup-2']);
    expect(plan.approvePlan('inexistente', [])).toMatchObject({ ok: false });
    const approved = plan.approvePlan(generated.plan.id, ['setup-1', 'setup-2']);
    expect(approved.ok && approved.plan.steps.every((s) => s.enabled)).toBe(true);
    expect(plan.getSetupPlan()?.id).toBe(generated.plan.id);
  });

  it('IA que não gera plano válido vira erro invalid-plan', async () => {
    vi.stubGlobal('fetch', aiReply({ steps: 'x' }));
    expect(await plan.generatePlan()).toMatchObject({ ok: false, error: 'invalid-plan' });
  });

  it('diagnostica um passo que falhou e aplica a correção antes dele', async () => {
    const approved = plan.getApprovedPlan()!;
    expect(await stepFix.previewStepFix('setup-1')).toMatchObject({ error: 'missing-context' });
    // spawn está simulado e não devolve processo: o apt.update falha sem rodar pkexec de verdade.
    runner.setExecEventSink(() => undefined);
    expect(runner.startExecution(approved.id)).toEqual({ ok: true });
    for (let i = 0; i < 50 && !runner.getStepFailure('setup-1'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(runner.getStepFailure('setup-1')).not.toBeNull();

    const preview = await stepFix.previewStepFix('setup-1');
    expect(preview.ok && preview.preview.items[0]).toContain('Saída do passo que falhou');
    vi.stubGlobal('fetch', aiReply({ diagnosis: 'Falta permissão', steps: [{ action: 'manual', params: [{ name: 'instruction', value: 'Rode com sudo' }], title: 'Manual', reason: 'r' }], alreadyOk: [], warnings: [] }));
    const generated = await stepFix.generateStepFix('setup-1');
    expect(generated.ok && generated.plan.steps[0].id).toBe('sfix1-1');
    expect(stepFix.applyGeneratedStepFix('outro', [])).toMatchObject({ ok: false });
    if (generated.ok) {
      expect(stepFix.applyGeneratedStepFix(generated.plan.id, [])).toEqual({ ok: true });
    }
    await flush();
    runner.cancelExecution();
  });

  it('correção do passo 7 só existe quando a aplicação não subiu', async () => {
    expect(fix.getFixStatus()).toEqual({ attemptsUsed: 0, canFix: false });
    expect(await fix.previewFixPayload()).toMatchObject({ error: 'missing-context' });
    expect(await fix.generateFix()).toMatchObject({ error: 'limit-reached' });
  });
});
