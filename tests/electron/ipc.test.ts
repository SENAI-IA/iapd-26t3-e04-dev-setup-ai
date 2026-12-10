// Testes da fronteira do main: handlers IPC (validação da entrada do renderer), preload,
// ciclo de vida do app, janela e cliente MCP. Electron e SDK do MCP simulados.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IPC } from '../../shared/ipc';

const sim = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  exposed: null as Record<string, unknown> | null,
  invoke: vi.fn(async (...args: unknown[]) => args),
  listeners: new Map<string, (...args: unknown[]) => void>(),
  removeListener: vi.fn(),
  windows: [] as { options: unknown; loadURL: ReturnType<typeof vi.fn>; loadFile: ReturnType<typeof vi.fn> }[],
  appEvents: new Map<string, () => void>(),
  whenReady: vi.fn(() => Promise.resolve()),
  quit: vi.fn(),
  service: vi.fn((...args: unknown[]) => ({ called: args })),
  mcp: { callTool: vi.fn(), connect: vi.fn(), close: vi.fn(async () => undefined), transports: [] as string[] },
  ideCheck: null as { mcpUrl: string | null } | null,
}));

vi.mock('electron', () => {
  class BrowserWindow {
    static getAllWindows = () => sim.windows;
    loadURL = vi.fn();
    loadFile = vi.fn();
    webContents = { openDevTools: vi.fn() };
    constructor(public options: unknown) {
      sim.windows.push(this);
    }
  }
  return {
    ipcMain: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => sim.handlers.set(channel, fn) },
    contextBridge: { exposeInMainWorld: (_key: string, api: Record<string, unknown>) => { sim.exposed = api; } },
    ipcRenderer: {
      invoke: sim.invoke,
      on: (channel: string, fn: (...args: unknown[]) => void) => sim.listeners.set(channel, fn),
      removeListener: sim.removeListener,
    },
    app: {
      isPackaged: false, getPath: () => '/tmp', whenReady: sim.whenReady, quit: sim.quit,
      on: (event: string, fn: () => void) => sim.appEvents.set(event, fn),
    },
    BrowserWindow,
  };
});

// Cada service vira um espião que devolve os argumentos recebidos.
const spyModule = (names: string[]) => Object.fromEntries(names.map((name) => [name, (...args: unknown[]) => sim.service(name, ...args)]));
vi.mock('../../electron/services/project', () => spyModule(['pickProject']));
vi.mock('../../electron/services/ide', () => ({ ...spyModule(['checkIde', 'openProjectInIde']), getLastIdeCheck: () => sim.ideCheck }));
vi.mock('../../electron/services/scan', () => spyModule(['runScan']));
vi.mock('../../electron/services/aiSettings', () => ({
  ...spyModule(['getPublicSettings', 'saveSettings']),
  isValidSettingsInput: (value: unknown) => typeof value === 'object' && value !== null && 'providerId' in value,
}));
vi.mock('../../electron/services/fix', () => spyModule(['generateFix', 'getFixStatus', 'previewFixPayload']));
vi.mock('../../electron/services/plan', () => spyModule(['approvePlan', 'generatePlan', 'previewPlanPayload']));
vi.mock('../../electron/services/execution/runner', () => spyModule([
  'cancelExecution', 'confirmManual', 'retryStep', 'setExecEventSink', 'skipStep', 'startExecution', 'submitEnv',
]));
vi.mock('../../electron/services/fix/stepFix', () => spyModule(['applyGeneratedStepFix', 'generateStepFix', 'previewStepFix']));
vi.mock('../../electron/services/logs', () => spyModule(['openLogsFolder']));
vi.mock('../../electron/services/run', () => spyModule(['openAppUrl', 'setRunEventSink', 'startRun', 'startRunInTerminal', 'stopTerminalRun']));

vi.mock('@modelcontextprotocol/sdk/client/index.js', () => ({
  Client: class {
    connect = sim.mcp.connect;
    callTool = sim.mcp.callTool;
    close = sim.mcp.close;
  },
}));
vi.mock('@modelcontextprotocol/sdk/client/sse.js', () => ({ SSEClientTransport: class { constructor() { sim.mcp.transports.push('sse'); } } }));
vi.mock('@modelcontextprotocol/sdk/client/streamableHttp.js', () => ({
  StreamableHTTPClientTransport: class { constructor() { sim.mcp.transports.push('http'); } },
}));

const call = (channel: string, ...args: unknown[]) => sim.handlers.get(channel)!({ sender: { isDestroyed: () => false, send: vi.fn() } }, ...args);

describe('main e handlers IPC', async () => {
  await import('../../electron/main');

  beforeEach(() => sim.service.mockClear());

  it('registra um handler para cada canal de pedido', () => {
    const requestChannels = Object.values(IPC).filter((c) => c !== IPC.EXEC_EVENT && c !== IPC.RUN_EVENT);
    expect([...sim.handlers.keys()].sort()).toEqual([...requestChannels].sort());
  });

  it('delegam aos services sem lógica própria', async () => {
    call(IPC.PROJECT_SELECT);
    call(IPC.IDE_CHECK);
    call(IPC.IDE_OPEN_PROJECT);
    call(IPC.SCAN_RUN);
    call(IPC.AI_SETTINGS_GET);
    call(IPC.PLAN_PREVIEW);
    call(IPC.PLAN_GENERATE);
    call(IPC.FIX_STATUS);
    call(IPC.FIX_PREVIEW);
    call(IPC.FIX_GENERATE);
    call(IPC.EXEC_CANCEL);
    call(IPC.RUN_START);
    call(IPC.RUN_START_TERMINAL);
    call(IPC.RUN_STOP_TERMINAL);
    call(IPC.LOGS_OPEN);
    const names = sim.service.mock.calls.map((c) => c[0]);
    expect(names).toEqual(expect.arrayContaining([
      'pickProject', 'checkIde', 'openProjectInIde', 'runScan', 'getPublicSettings', 'previewPlanPayload', 'generatePlan',
      'getFixStatus', 'previewFixPayload', 'generateFix', 'cancelExecution', 'startRun', 'startRunInTerminal',
      'stopTerminalRun', 'openLogsFolder', 'setExecEventSink', 'setRunEventSink',
    ]));
  });

  it('recusa entrada inválida do renderer antes de chamar o service', () => {
    const invalid = { ok: false, message: 'Dados inválidos enviados pela interface.' };
    expect(call(IPC.PLAN_APPROVE, '../x', [])).toEqual(invalid);
    expect(call(IPC.EXEC_START, 42)).toEqual(invalid);
    expect(call(IPC.EXEC_RETRY, '')).toEqual(invalid);
    expect(call(IPC.EXEC_SKIP, null)).toEqual(invalid);
    expect(call(IPC.EXEC_CONFIRM, {})).toEqual(invalid);
    expect(call(IPC.EXEC_SUBMIT_ENV, 's1', { 'a b': 'x' })).toEqual(invalid);
    expect(call(IPC.EXEC_FIX_PREVIEW, 1)).toEqual(invalid);
    expect(call(IPC.EXEC_FIX_GENERATE, 1)).toEqual(invalid);
    expect(call(IPC.EXEC_FIX_APPLY, 'p', 'x')).toEqual(invalid);
    expect(call(IPC.RUN_OPEN_URL, 1)).toEqual(invalid);
    expect(() => call(IPC.AI_SETTINGS_SAVE, 'x')).toThrow('Configurações de IA inválidas.');
    expect(sim.service.mock.calls.filter((c) => !String(c[0]).startsWith('set'))).toEqual([]);
  });

  it('repassa entrada válida ao service', () => {
    call(IPC.PLAN_APPROVE, 'plan-1', ['setup-1']);
    call(IPC.EXEC_START, 'plan-1');
    call(IPC.EXEC_RETRY, 's1');
    call(IPC.EXEC_SKIP, 's1');
    call(IPC.EXEC_CONFIRM, 's1');
    call(IPC.EXEC_SUBMIT_ENV, 's1', { DB_USER: 'x' });
    call(IPC.EXEC_FIX_PREVIEW, 's1');
    call(IPC.EXEC_FIX_GENERATE, 's1');
    call(IPC.EXEC_FIX_APPLY, 'p', ['a']);
    call(IPC.RUN_OPEN_URL, 'http://localhost');
    call(IPC.AI_SETTINGS_SAVE, { providerId: 'gemini' });
    expect(sim.service).toHaveBeenCalledWith('approvePlan', 'plan-1', ['setup-1']);
    expect(sim.service).toHaveBeenCalledWith('submitEnv', 's1', { DB_USER: 'x' });
    expect(sim.service).toHaveBeenCalledWith('applyGeneratedStepFix', 'p', ['a']);
    expect(sim.service).toHaveBeenCalledWith('saveSettings', { providerId: 'gemini' });
  });

  it('cria a janela isolada quando o app fica pronto e encerra ao fechar', async () => {
    await Promise.resolve();
    expect(sim.windows).toHaveLength(1);
    expect(sim.windows[0].options).toMatchObject({ webPreferences: { contextIsolation: true, nodeIntegration: false } });
    sim.appEvents.get('activate')!();
    expect(sim.windows).toHaveLength(1);
    // Sem janelas abertas, "activate" recria a janela, que carrega o HTML buildado.
    sim.windows.length = 0;
    sim.appEvents.get('activate')!();
    expect(sim.windows).toHaveLength(1);
    expect(sim.windows[0].loadFile).toHaveBeenCalled();
    sim.appEvents.get('window-all-closed')!();
    expect(sim.quit).toHaveBeenCalled();
  });

  it('em desenvolvimento, a janela carrega o servidor do Vite', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DEV_SERVER_URL', 'http://localhost:5173');
    const { createWindow } = await import('../../electron/window');
    createWindow();
    expect(sim.windows.at(-1)!.loadURL).toHaveBeenCalledWith('http://localhost:5173');
    vi.unstubAllEnvs();
  });
});

describe('preload', async () => {
  await import('../../electron/preload');
  const api = sim.exposed as unknown as import('../../shared/types').DevSetupApi;

  it('cada função da API chama o canal IPC certo', async () => {
    await api.selectProject();
    await api.ide.check();
    await api.ide.openProject();
    await api.scan.run();
    await api.ai.getSettings();
    await api.ai.saveSettings({ providerId: 'gemini', model: '' });
    await api.plan.preview();
    await api.plan.generate();
    await api.plan.approve('p', ['a']);
    await api.exec.start('p');
    await api.exec.retry('s');
    await api.exec.skip('s');
    await api.exec.confirm('s');
    await api.exec.submitEnv('s', { A: '1' });
    await api.exec.cancel();
    await api.exec.fixPreview('s');
    await api.exec.fixGenerate('s');
    await api.exec.fixApply('p', ['a']);
    await api.run.start();
    await api.run.startTerminal();
    await api.run.stopTerminal();
    await api.run.openUrl('http://localhost');
    await api.fix.status();
    await api.fix.preview();
    await api.fix.generate();
    await api.openLogs();
    const channels = sim.invoke.mock.calls.map((c) => c[0]);
    expect(new Set(channels).size).toBe(26);
    expect(sim.invoke).toHaveBeenCalledWith(IPC.PLAN_APPROVE, 'p', ['a']);
    expect(api.versions.node).toBe(process.versions.node);
  });

  it('assina eventos e devolve a função que cancela', () => {
    const received: unknown[] = [];
    const stopExec = api.exec.onEvent((e) => received.push(e));
    const stopRun = api.run.onEvent((e) => received.push(e));
    sim.listeners.get(IPC.EXEC_EVENT)!({}, { type: 'finished' });
    sim.listeners.get(IPC.RUN_EVENT)!({}, { type: 'waiting-ide-confirm' });
    stopExec();
    stopRun();
    expect(received).toEqual([{ type: 'finished' }, { type: 'waiting-ide-confirm' }]);
    expect(sim.removeListener).toHaveBeenCalledTimes(2);
  });
});

describe('mcpClient', async () => {
  const { callMcpTool } = await import('../../electron/services/execution/mcpClient');

  beforeEach(() => {
    sim.mcp.callTool.mockReset();
    sim.mcp.transports = [];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('sem URL do MCP, pede para voltar ao passo 2', async () => {
    sim.ideCheck = { mcpUrl: null };
    expect(await callMcpTool('x', {})).toMatchObject({ ok: false });
  });

  it('conecta uma vez por URL e junta o texto da resposta', async () => {
    sim.ideCheck = { mcpUrl: 'http://127.0.0.1:64342/sse' };
    sim.mcp.callTool.mockResolvedValue({ content: [{ type: 'text', text: 'a' }, { type: 'image' }, { text: 'b' }] });
    expect(await callMcpTool('get_run_configurations', {})).toEqual({ ok: true, text: 'a\n\nb' });
    await callMcpTool('get_run_configurations', {});
    expect(sim.mcp.transports).toEqual(['sse']);
    sim.ideCheck = { mcpUrl: 'http://127.0.0.1:64342/stream' };
    sim.mcp.callTool.mockResolvedValue({ content: 'não é lista' });
    expect(await callMcpTool('x', {})).toEqual({ ok: true, text: '' });
    expect(sim.mcp.transports).toEqual(['sse', 'http']);
  });

  it('traduz erro da tool e falha de conexão', async () => {
    sim.mcp.callTool.mockResolvedValue({ isError: true, content: [] });
    expect(await callMcpTool('create_new_file', {})).toEqual({ ok: false, message: 'A tool create_new_file falhou.' });
    sim.mcp.callTool.mockRejectedValue(new Error('fora'));
    expect(await callMcpTool('x', {})).toMatchObject({ ok: false, message: expect.stringContaining('não respondeu') });
  });
});
