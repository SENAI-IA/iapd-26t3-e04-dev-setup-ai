// Testes da correção do passo 7: só quando a aplicação não subiu e no máximo MAX_FIX_ATTEMPTS vezes.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RunOutcome } from '../../shared/run';
import { BASIS } from '../renderer/fakeApi';

const sim = vi.hoisted(() => ({
  outcome: null as RunOutcome | null,
  settings: { providerId: 'gemini', apiKey: 'k' } as { providerId: string; apiKey: string } | null,
  prepared: vi.fn(),
  request: vi.fn(),
  register: vi.fn(),
}));

vi.mock('../../electron/services/run', () => ({ getLastRun: () => ({ outcome: sim.outcome, lines: ['ERROR x'] }) }));
vi.mock('../../electron/services/aiSettings', () => ({ getSettingsWithKey: () => sim.settings }));
vi.mock('../../electron/services/plan', () => ({ registerGeneratedPlan: sim.register }));
vi.mock('../../electron/services/fix/fixRequest', () => ({
  NO_SETTINGS: { ok: false, error: 'no-settings', message: 'sem chave' },
  prepareFixInput: sim.prepared,
  buildFixPreview: (_prepared: unknown, label: string) => ({ ok: true, preview: { items: [label] } }),
  requestFixPlan: sim.request,
}));

const failed: RunOutcome = { ok: false, reason: 'http-failed', message: 'Não respondeu', lastLines: [], canUseTerminal: false };
const fixPlan = { id: 'fix-plan', basedOn: BASIS, kind: 'fix', steps: [], alreadyOk: [], warnings: [], diagnosis: 'd' };

let fix: typeof import('../../electron/services/fix');

beforeEach(async () => {
  vi.resetModules();
  fix = await import('../../electron/services/fix');
  sim.outcome = failed;
  sim.settings = { providerId: 'gemini', apiKey: 'k' };
  sim.prepared.mockResolvedValue({ ok: true, input: {}, basis: BASIS, fullJavaList: null });
  sim.request.mockResolvedValue({ ok: true, plan: fixPlan });
  sim.register.mockReset();
});

describe('correção do passo 7', () => {
  it('mostra o log da execução na prévia, com a fase run', async () => {
    expect(await fix.previewFixPayload()).toEqual({ ok: true, preview: { items: ['Log da execução'] } });
    expect(sim.prepared).toHaveBeenCalledWith({ phase: 'run', message: 'Não respondeu', lines: ['ERROR x'] });
  });

  it('gera, registra e conta a única tentativa', async () => {
    expect(fix.getFixStatus()).toEqual({ attemptsUsed: 0, canFix: true });
    expect(await fix.generateFix()).toEqual({ ok: true, plan: fixPlan });
    expect(sim.register).toHaveBeenCalledWith(fixPlan);
    expect(fix.getFixStatus()).toEqual({ attemptsUsed: 1, canFix: false });
    expect(await fix.generateFix()).toMatchObject({ ok: false, error: 'limit-reached' });
  });

  it('não conta tentativa quando a IA falha, sem chave ou sem contexto', async () => {
    sim.request.mockResolvedValueOnce({ ok: false, error: 'auth', message: 'x' });
    expect(await fix.generateFix()).toMatchObject({ ok: false, error: 'auth' });
    sim.settings = null;
    expect(await fix.generateFix()).toMatchObject({ error: 'no-settings' });
    sim.settings = { providerId: 'gemini', apiKey: 'k' };
    sim.prepared.mockResolvedValueOnce({ ok: false, error: 'missing-context', message: 'm' });
    expect(await fix.generateFix()).toMatchObject({ error: 'missing-context' });
    expect(fix.getFixStatus().attemptsUsed).toBe(0);
  });

  it('aplicação no ar não tem correção', async () => {
    sim.outcome = { ok: true, url: 'http://localhost:8080/', startedInMs: 1, viaTerminal: false };
    expect(fix.getFixStatus().canFix).toBe(false);
    expect(await fix.previewFixPayload()).toMatchObject({ error: 'missing-context' });
  });
});
