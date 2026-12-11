// Testes dos adaptadores de IA (fetch simulado), do laço de validação e da montagem do prompt.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAiProvider } from '../../electron/services/ai';
import { requestValidatedPlan, MAX_PLAN_RETRIES } from '../../electron/services/plan/aiPlanner';
import { buildFixMessages, buildPlanMessages, buildSystemPrompt } from '../../electron/services/plan/planPrompt';
import { makeFacts, makeIde, makeScan, makeStep } from '../fixtures';

const request = { system: 's', user: 'u', schemaName: 'setup_plan', schema: { type: 'object' } };

function mockFetch(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: init.ok ?? true, status: init.status ?? 200, json: async () => body });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('provedor compatível com OpenAI (Gemini/OpenAI)', () => {
  const provider = () => createAiProvider({ providerId: 'gemini', apiKey: 'k', model: ' ' });

  it('envia o schema e devolve o texto', async () => {
    const fetchMock = mockFetch({ choices: [{ finish_reason: 'stop', message: { content: '{"a":1}' } }] });
    await expect(provider().generateJson(request)).resolves.toEqual({ ok: true, text: '{"a":1}' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('gemini-3.8-flash');
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(init.headers.Authorization).toBe('Bearer k');
  });

  it.each([
    [{ choices: [] }, 'invalid-response'],
    [{ choices: [{ message: { refusal: 'não' } }] }, 'refused'],
    [{ choices: [{ finish_reason: 'length', message: { content: 'x' } }] }, 'truncated'],
    [{ choices: [{ message: { content: '' } }] }, 'invalid-response'],
  ])('traduz resposta %j em %s', async (body, error) => {
    mockFetch(body);
    await expect(provider().generateJson(request)).resolves.toMatchObject({ ok: false, error });
  });

  it('traduz status HTTP e falha de rede', async () => {
    mockFetch({}, { ok: false, status: 401 });
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'auth' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'network' });
    const abort = Object.assign(new Error('abort'), { name: 'AbortError' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'timeout' });
  });
});

describe('provedor Claude', () => {
  const provider = () => createAiProvider({ providerId: 'claude', apiKey: 'k', model: 'claude-x' });

  it('usa a Messages API e lê o bloco de texto', async () => {
    const fetchMock = mockFetch({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: '{}' }] });
    await expect(provider().generateJson(request)).resolves.toEqual({ ok: true, text: '{}' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers['x-api-key']).toBe('k');
    expect(JSON.parse(init.body).model).toBe('claude-x');
  });

  it.each([
    [{ stop_reason: 'refusal' }, 'refused'],
    [{ stop_reason: 'max_tokens' }, 'truncated'],
    [{ content: [] }, 'invalid-response'],
  ])('traduz resposta %j em %s', async (body, error) => {
    mockFetch(body);
    await expect(provider().generateJson(request)).resolves.toMatchObject({ ok: false, error });
  });

  it('traduz erro HTTP, rede e timeout', async () => {
    mockFetch({}, { ok: false, status: 503 });
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'server' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('x')));
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'network' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Object.assign(new Error('a'), { name: 'AbortError' })));
    await expect(provider().generateJson(request)).resolves.toMatchObject({ error: 'timeout' });
  });
});

describe('requestValidatedPlan', () => {
  const settings = { providerId: 'openai' as const, apiKey: 'k' };
  const reply = (content: string) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });

  it('devolve os erros do validador à IA e aceita a resposta corrigida', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply('{"bad":true}')).mockResolvedValueOnce(reply('{"good":true}'));
    vi.stubGlobal('fetch', fetchMock);
    const result = await requestValidatedPlan({
      settings, system: 's', user: 'pedido', schemaName: 'x', schema: {},
      validate: (raw) => (raw && typeof raw === 'object' && 'good' in raw ? { ok: true, plan: raw } : { ok: false, errors: ['erro X'] }),
    });
    expect(result.ok).toBe(true);
    expect(result.log.validationErrors).toEqual([['erro X']]);
    const secondUser = JSON.parse(fetchMock.mock.calls[1][1].body).messages[1].content;
    expect(secondUser).toContain('Corrija estes erros:\n- erro X');
  });

  it('desiste depois do limite de correções', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply('{}')));
    const result = await requestValidatedPlan({
      settings, system: 's', user: 'u', schemaName: 'x', schema: {}, validate: () => ({ ok: false, errors: ['e'] }),
    });
    expect(result.ok).toBe(false);
    expect(result.log.rawResponses).toHaveLength(MAX_PLAN_RETRIES + 1);
  });

  it('repassa a falha do provedor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    const result = await requestValidatedPlan({
      settings, system: 's', user: 'u', schemaName: 'x', schema: {}, validate: () => ({ ok: false, errors: [] }),
    });
    expect(result).toMatchObject({ ok: false, ai: { error: 'quota' } });
  });
});

describe('planPrompt', () => {
  const input = { facts: makeFacts(), ide: makeIde(), scan: makeScan(), sdkmanJavaVersions: null };

  it('descreve o catálogo com as regras de cada parâmetro', () => {
    const system = buildSystemPrompt();
    expect(system).toContain('- apt.install:');
    expect(system).toContain('package: um de [git');
    expect(system).toContain('version: formato');
    expect(system).toContain('jdkPath (opcional): texto até 300 caracteres');
    expect(system).toContain('keys: lista separada por vírgula');
    expect(system).toContain('useWrapper: "true" ou "false"');
    expect(system).toContain('wildfly:dev (usa wildfly-maven-plugin)');
    expect(system).not.toContain('package (');
  });

  it('mascara segredos do README e do compose e conta quantos', () => {
    const messages = buildPlanMessages(input);
    expect(messages.user).not.toContain('abc123');
    expect(messages.user).not.toContain('segredo123');
    expect(messages.user).toContain('não conferidas (sem internet)');
    expect(messages.maskedCount).toBe(2);
  });

  it('acrescenta falha, log e plano executado na correção', () => {
    const step = makeStep('setup-1', 'apt.update');
    const base = { ...input, executedSteps: [{ step, status: 'failed' as const }], logExcerpt: ['ERROR x'], failureMessage: 'caiu' };
    const runFix = buildFixMessages({ ...base, phase: 'run' });
    const stepFix = buildFixMessages({ ...base, phase: 'step' });
    expect(runFix.system).toContain('a aplicação não subiu');
    expect(stepFix.system).toContain('um passo da instalação falhou');
    expect(runFix.user).toContain('"falha": "caiu"');
    expect(runFix.user).toContain('"status": "failed"');
  });
});
