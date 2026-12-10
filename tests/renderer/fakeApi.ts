// API window.devSetup falsa para os testes do renderer: respostas prontas e eventos disparados pelo teste.
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { ExecEvent } from '../../shared/execution';
import { planBasis, type ApprovedPlan, type GeneratedPlan } from '../../shared/plan';
import type { RunEvent } from '../../shared/run';
import type { AiSettingsPublic, DevSetupApi } from '../../shared/types';
import { HOME, makeIde, makeScan, makeStep, PROJECT_PATH } from '../fixtures';

export const SCAN = makeScan();
export const BASIS = planBasis(PROJECT_PATH, PROJECT_PATH, SCAN.collectedAt);

export const SETUP_PLAN: GeneratedPlan = {
  id: 'plan-setup', basedOn: BASIS, kind: 'setup',
  steps: [
    makeStep('setup-1', 'sdkman.install', { candidate: 'java', version: '21.0.2-tem' }),
    makeStep('setup-2', 'ide.setProjectJdk', { jdkPath: `${HOME}/.sdkman/candidates/java/21.0.2-tem` }),
    makeStep('setup-3', 'apt.install', { package: 'git' }),
  ],
  alreadyOk: [{ item: 'Maven', reason: 'mvnw presente' }],
  warnings: ['README pede Java 17; .sdkmanrc pede 21.'],
};

export const FIX_PLAN: GeneratedPlan = {
  id: 'plan-fix', basedOn: BASIS, kind: 'fix', diagnosis: 'Senha do banco errada.',
  steps: [makeStep('fix-1', 'env.updateValues', { keys: 'DB_PASSWORD' }), makeStep('fix-2', 'manual', { instruction: 'Crie o banco' })],
  alreadyOk: [], warnings: [],
};

export const STEP_FIX_PLAN: GeneratedPlan = {
  id: 'plan-stepfix', basedOn: BASIS, kind: 'fix', diagnosis: 'Falta o curl.',
  steps: [makeStep('sfix1-1', 'apt.install', { package: 'curl' })],
  alreadyOk: [], warnings: ['Talvez precise de proxy.'],
};

export const PREVIEW = {
  providerLabel: 'Google Gemini (tier gratuito)', usesDataForTraining: true,
  items: ['Fatos do pom.xml'], maskedCount: 2, payload: 'conteúdo enviado',
};

type Api = DevSetupApi;

const approveFrom = (plan: GeneratedPlan, ids: string[]): ApprovedPlan => ({
  id: plan.id, basedOn: plan.basedOn, kind: plan.kind, steps: plan.steps.map((s) => ({ ...s, enabled: ids.includes(s.id) })),
});

export function installFakeApi() {
  const execListeners = new Set<(event: ExecEvent) => void>();
  const runListeners = new Set<(event: RunEvent) => void>();
  let settings: AiSettingsPublic = { providerId: 'gemini', model: '', hasKey: true, keyStorage: 'cofre' };
  const ok = { ok: true as const };

  const api = {
    versions: { node: '22.0.0', chrome: '130', electron: '33.2.1' },
    selectProject: vi.fn<Api['selectProject']>(async () => ({ path: PROJECT_PATH, name: 'projeto', isMaven: true })),
    ide: {
      check: vi.fn<Api['ide']['check']>(async () => ({ ok: true, data: makeIde() })),
      openProject: vi.fn<Api['ide']['openProject']>(async () => ok),
    },
    scan: { run: vi.fn<Api['scan']['run']>(async () => ({ ok: true, data: SCAN })) },
    ai: {
      getSettings: vi.fn<Api['ai']['getSettings']>(async () => settings),
      saveSettings: vi.fn<Api['ai']['saveSettings']>(async (input) => {
        settings = { ...settings, providerId: input.providerId, model: input.model };
        return settings;
      }),
    },
    plan: {
      preview: vi.fn<Api['plan']['preview']>(async () => ({ ok: true, preview: PREVIEW })),
      generate: vi.fn<Api['plan']['generate']>(async () => ({ ok: true, plan: SETUP_PLAN })),
      approve: vi.fn<Api['plan']['approve']>(async (planId, ids) => ({
        ok: true, plan: approveFrom(planId === FIX_PLAN.id ? FIX_PLAN : SETUP_PLAN, ids),
      })),
    },
    exec: {
      start: vi.fn<Api['exec']['start']>(async () => ok),
      retry: vi.fn<Api['exec']['retry']>(async () => ok),
      skip: vi.fn<Api['exec']['skip']>(async () => ok),
      confirm: vi.fn<Api['exec']['confirm']>(async () => ok),
      submitEnv: vi.fn<Api['exec']['submitEnv']>(async () => ok),
      cancel: vi.fn<Api['exec']['cancel']>(async () => ok),
      fixPreview: vi.fn<Api['exec']['fixPreview']>(async () => ({ ok: true, preview: PREVIEW })),
      fixGenerate: vi.fn<Api['exec']['fixGenerate']>(async () => ({ ok: true, plan: STEP_FIX_PLAN })),
      fixApply: vi.fn<Api['exec']['fixApply']>(async () => ok),
      onEvent: (listener: (event: ExecEvent) => void) => {
        execListeners.add(listener);
        return () => execListeners.delete(listener);
      },
    },
    run: {
      start: vi.fn<Api['run']['start']>(async () => ok),
      startTerminal: vi.fn<Api['run']['startTerminal']>(async () => ok),
      stopTerminal: vi.fn<Api['run']['stopTerminal']>(async () => ok),
      openUrl: vi.fn<Api['run']['openUrl']>(async () => ok),
      onEvent: (listener: (event: RunEvent) => void) => {
        runListeners.add(listener);
        return () => runListeners.delete(listener);
      },
    },
    fix: {
      status: vi.fn<Api['fix']['status']>(async () => ({ attemptsUsed: 0, canFix: true })),
      preview: vi.fn<Api['fix']['preview']>(async () => ({ ok: true, preview: PREVIEW })),
      generate: vi.fn<Api['fix']['generate']>(async () => ({ ok: true, plan: FIX_PLAN })),
    },
    openLogs: vi.fn<Api['openLogs']>(async () => undefined),
  } satisfies DevSetupApi;

  window.devSetup = api;
  return {
    api,
    emitExec: (...events: ExecEvent[]) => act(() => events.forEach((e) => execListeners.forEach((l) => l(e)))),
    emitRun: (...events: RunEvent[]) => act(() => events.forEach((e) => runListeners.forEach((l) => l(e)))),
  };
}
