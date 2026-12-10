// Testes do executor do passo 5: ordem verificar → executar → verificar, falha, pular, reexecutar,
// confirmação manual, formulário do .env, cancelamento e correção inserida antes do passo que falhou.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExecEvent } from '../../shared/execution';
import type { ApprovedPlan } from '../../shared/plan';
import type { ActionHandler } from '../../electron/services/execution/actions/types';
import { makeStep, PROJECT_PATH } from '../fixtures';

const state = vi.hoisted(() => ({
  plan: null as ApprovedPlan | null,
  handlers: {} as Record<string, ActionHandler>,
}));

vi.mock('../../electron/services/logs', () => ({ appendJsonLine: vi.fn(), timestampedName: () => 'exec.jsonl' }));
vi.mock('../../electron/services/plan', () => ({ getApprovedPlan: () => state.plan }));
vi.mock('../../electron/services/project', () => ({ getSelectedProjectPath: () => PROJECT_PATH }));
vi.mock('../../electron/services/execution/actions', () => ({ ACTION_HANDLERS: new Proxy({}, { get: (_t, key: string) => state.handlers[key] }) }));

type Runner = typeof import('../../electron/services/execution/runner');
let runner: Runner;
let events: ExecEvent[];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const statusesOf = (stepId: string) => events.filter((e) => e.type === 'status' && e.stepId === stepId).map((e) => e.type === 'status' && e.status);

function approve(steps = [makeStep('s1', 'apt.update'), makeStep('s2', 'manual', { instruction: 'faça' }), makeStep('s3', 'apt.install', { package: 'git' }, false)]) {
  state.plan = { id: 'plan-1', basedOn: 'b', kind: 'setup', steps };
}

beforeEach(async () => {
  vi.resetModules();
  runner = await import('../../electron/services/execution/runner');
  events = [];
  runner.setExecEventSink((event) => events.push(event));
  state.handlers = {
    'apt.update': { run: async (_s, ctx) => { ctx.output('ok'); return { ok: true }; } },
    manual: { run: async (step, ctx) => { await ctx.requestConfirm(step.params[0].value); return { ok: true }; } },
    'apt.install': { check: async () => true, run: async () => ({ ok: true }) },
  };
  approve();
});

describe('startExecution', () => {
  it('recusa plano diferente do aprovado', () => {
    expect(runner.startExecution('outro')).toMatchObject({ ok: false });
  });

  it('roda os passos marcados e espera a confirmação manual', async () => {
    expect(runner.startExecution('plan-1')).toEqual({ ok: true });
    await flush();
    expect(statusesOf('s1')).toEqual(['running', 'ok']);
    expect(events).toContainEqual({ type: 'need-confirm', stepId: 's2', instruction: 'faça' });
    expect(runner.startExecution('plan-1')).toMatchObject({ ok: false, message: 'Já existe um passo em execução.' });
    expect(runner.confirmManual('s1')).toMatchObject({ ok: false });
    expect(runner.confirmManual('s2')).toEqual({ ok: true });
    await flush();
    expect(statusesOf('s2')).toEqual(['running', 'waiting-user', 'ok']);
    expect(events.at(-1)).toEqual({ type: 'finished', planId: 'plan-1', allDone: true });
    expect(runner.getExecutionReport().map((r) => r.status)).toEqual(['ok', 'ok', 'not-run']);
  });

  it('marca já ok quando a verificação prévia passa e falha quando a verificação final não confirma', async () => {
    let installed = false;
    state.handlers['apt.install'] = { check: async () => installed, run: async () => ({ ok: true }) };
    approve([makeStep('a', 'apt.install', { package: 'git' }), makeStep('b', 'apt.install', { package: 'curl' })]);
    runner.startExecution('plan-1');
    await flush();
    expect(statusesOf('a')).toEqual(['checking', 'running', 'checking', 'failed']);
    installed = true;
    expect(runner.retryStep('a')).toEqual({ ok: true });
    await flush();
    expect(statusesOf('a').slice(-2)).toEqual(['checking', 'already-ok']);
    expect(statusesOf('b')).toEqual(['checking', 'already-ok']);
  });
});

describe('falhas, pular e diagnóstico', () => {
  beforeEach(async () => {
    state.handlers['apt.update'] = { run: async (_s, ctx) => { ctx.output('E: falhou'); return { ok: false, message: 'código 100' }; } };
    runner.startExecution('plan-1');
    await flush();
  });

  it('para na falha e guarda saída e motivo para a IA', () => {
    expect(statusesOf('s1')).toEqual(['running', 'failed']);
    expect(runner.getStepFailure('s1')).toMatchObject({ message: 'código 100', lines: ['E: falhou'], diagnosesUsed: 0 });
    expect(runner.getStepFailure('s2')).toBeNull();
    const failure = runner.getStepFailure('s1')!;
    expect(runner.hasDiagnosesLeft(failure)).toBe(true);
    runner.countDiagnosis('s1');
    runner.countDiagnosis('s1');
    expect(runner.hasDiagnosesLeft(runner.getStepFailure('s1')!)).toBe(false);
  });

  it('só reexecuta ou pula o passo que falhou', async () => {
    expect(runner.retryStep('s2')).toMatchObject({ ok: false });
    expect(runner.skipStep('s2')).toMatchObject({ ok: false });
    expect(runner.skipStep('s1')).toEqual({ ok: true });
    await flush();
    expect(statusesOf('s1').at(-1)).toBe('skipped');
    expect(events).toContainEqual(expect.objectContaining({ type: 'need-confirm', stepId: 's2' }));
  });

  it('insere a correção antes do passo que falhou e continua dali', async () => {
    state.handlers['apt.update'] = { run: async () => ({ ok: true }) };
    const fix = makeStep('sfix1-1', 'apt.install', { package: 'curl' });
    expect(runner.applyStepFix('s2', [fix])).toMatchObject({ ok: false });
    expect(runner.applyStepFix('s1', [fix])).toEqual({ ok: true });
    await flush();
    expect(events).toContainEqual({ type: 'steps-added', planId: 'plan-1', beforeStepId: 's1', steps: [fix] });
    expect(statusesOf('sfix1-1')).toEqual(['checking', 'already-ok']);
    expect(statusesOf('s1').at(-1)).toBe('ok');
  });
});

describe('formulário do .env e cancelamento', () => {
  it('entrega os valores ao passo que pediu', async () => {
    let received: Record<string, string> = {};
    state.handlers['apt.update'] = {
      run: async (_s, ctx) => { received = await ctx.requestEnv([{ key: 'A', secret: false, defaultValue: null }]); return { ok: true }; },
    };
    runner.startExecution('plan-1');
    await flush();
    expect(events).toContainEqual(expect.objectContaining({ type: 'need-env', stepId: 's1' }));
    expect(runner.submitEnv('s2', {})).toMatchObject({ ok: false });
    expect(runner.submitEnv('s1', { A: '1' })).toEqual({ ok: true });
    await flush();
    expect(received).toEqual({ A: '1' });
  });

  it('cancelar rejeita a espera e marca o passo como cancelado', async () => {
    const cancel = vi.fn();
    state.handlers['apt.update'] = {
      run: async (_s, ctx) => { ctx.trackCancel(cancel); ctx.notifySudo('apt-get update'); await ctx.requestConfirm('x'); return { ok: true }; },
    };
    runner.startExecution('plan-1');
    await flush();
    expect(runner.cancelExecution()).toEqual({ ok: true });
    await flush();
    expect(cancel).toHaveBeenCalled();
    expect(events).toContainEqual({ type: 'sudo-notice', stepId: 's1', command: 'apt-get update' });
    expect(events).toContainEqual({ type: 'status', stepId: 's1', status: 'failed', message: 'Cancelado pelo dev.' });
  });

  it('erro inesperado vira falha do passo', async () => {
    state.handlers['apt.update'] = { run: async () => { throw new Error('boom'); } };
    runner.startExecution('plan-1');
    await flush();
    expect(events).toContainEqual({ type: 'status', stepId: 's1', status: 'failed', message: 'Erro inesperado: Error: boom' });
  });
});
