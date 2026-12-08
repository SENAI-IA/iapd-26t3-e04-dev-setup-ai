// Passo 7: pede à IA diagnóstico e plano de correção a partir do log, com o mesmo catálogo
// e o mesmo validador do plano. No máximo MAX_FIX_ATTEMPTS correções (spec 05, DD-10).
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import { AI_PROVIDER_PRESETS } from '../../../shared/aiProviders';
import type { PlanResponse, PreviewResponse } from '../../../shared/plan';
import { MAX_FIX_ATTEMPTS, type FixStatus } from '../../../shared/run';
import { getSettingsWithKey } from '../aiSettings';
import { getExecutionReport } from '../execution/runner';
import { writeJsonLog } from '../logs';
import { preparePlanContext, registerGeneratedPlan } from '../plan';
import { requestValidatedPlan } from '../plan/aiPlanner';
import { buildPlanSteps } from '../plan/planBuilder';
import { buildFixMessages, type FixInput } from '../plan/planPrompt';
import { FIX_SCHEMA } from '../plan/planSchema';
import { validateFixPlan } from '../plan/planValidation';
import { getLastRun } from '../run';
import { buildLogExcerpt } from './logExcerpt';

let attemptsUsed = 0;

export function getFixStatus(): FixStatus {
  const outcome = getLastRun().outcome;
  return { attemptsUsed, canFix: attemptsUsed < MAX_FIX_ATTEMPTS && outcome !== null && !outcome.ok };
}

type FixInputResult = { ok: true; input: FixInput; fullJavaList: string[] | null; basis: string } | Extract<PlanResponse, { ok: false }>;

async function prepareFixInput(): Promise<FixInputResult> {
  const { outcome, lines } = getLastRun();
  if (!outcome || outcome.ok) {
    return { ok: false, error: 'missing-context', message: 'Só há correção quando a aplicação não sobe.' };
  }
  const context = await preparePlanContext();
  if (!context.ok) {
    return context;
  }
  return {
    ok: true,
    basis: context.basis,
    fullJavaList: context.fullJavaList,
    input: { ...context.input, executedSteps: getExecutionReport(), logExcerpt: buildLogExcerpt(lines), failureMessage: outcome.message },
  };
}

export async function previewFixPayload(): Promise<PreviewResponse> {
  const prepared = await prepareFixInput();
  if (!prepared.ok) {
    return prepared;
  }
  const messages = buildFixMessages(prepared.input);
  const preset = AI_PROVIDER_PRESETS[getSettingsWithKey()?.providerId ?? 'gemini'];
  return {
    ok: true,
    preview: {
      providerLabel: preset.label,
      usesDataForTraining: preset.usesDataForTraining,
      items: [
        `Log da execução (${prepared.input.logExcerpt.length} linhas, até 300, credenciais mascaradas)`,
        'Plano executado e resultado de cada passo',
        'Os mesmos fatos do plano: projeto, IntelliJ e varredura',
      ],
      maskedCount: messages.maskedCount,
      payload: messages.user,
    },
  };
}

export async function generateFix(): Promise<PlanResponse> {
  if (!getFixStatus().canFix) {
    return { ok: false, error: 'limit-reached', message: `O limite de ${MAX_FIX_ATTEMPTS} correção automática já foi usado.` };
  }
  const settings = getSettingsWithKey();
  if (!settings) {
    return { ok: false, error: 'no-settings', message: 'Informe a chave de API no passo 4.' };
  }
  const prepared = await prepareFixInput();
  if (!prepared.ok) {
    return prepared;
  }
  const messages = buildFixMessages(prepared.input);
  const ctx = { ...prepared.input, sdkmanJavaVersions: prepared.fullJavaList, home: os.homedir() };
  const result = await requestValidatedPlan({
    settings, system: messages.system, user: messages.user, schemaName: 'fix_plan', schema: FIX_SCHEMA,
    validate: (raw) => validateFixPlan(raw, ctx),
  });
  writeJsonLog('fix', { userMessage: messages.user, ...result.log, ok: result.ok });
  if (!result.ok) {
    return { ok: false, error: result.ai?.error ?? 'invalid-plan', message: result.message };
  }
  attemptsUsed += 1;
  const plan = registerGeneratedPlan({
    id: randomUUID(), basedOn: prepared.basis, kind: 'fix', diagnosis: result.plan.diagnosis,
    steps: buildPlanSteps(result.plan.steps, 'fix'), alreadyOk: result.plan.alreadyOk, warnings: result.plan.warnings,
  });
  return { ok: true, plan };
}
