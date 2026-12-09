// Parte comum da correção com IA: monta a entrada (falha + log + plano executado), mostra o que
// será enviado e pede à IA um plano de correção validado. Usada pelo passo 7 e pelo diagnóstico do passo 5.
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import { AI_PROVIDER_PRESETS } from '../../../shared/aiProviders';
import type { GeneratedPlan, PlanResponse, PreviewResponse } from '../../../shared/plan';
import { getSettingsWithKey } from '../aiSettings';
import type { AiSettings } from '../ai';
import { getExecutionReport } from '../execution/runner';
import { writeJsonLog } from '../logs';
import { preparePlanContext } from '../plan';
import { requestValidatedPlan } from '../plan/aiPlanner';
import { buildPlanSteps } from '../plan/planBuilder';
import { buildFixMessages, type FixInput, type FixPhase } from '../plan/planPrompt';
import { FIX_SCHEMA } from '../plan/planSchema';
import { validateFixPlan } from '../plan/planValidation';
import { buildLogExcerpt } from './logExcerpt';

type Failure = Extract<PlanResponse, { ok: false }>;

export interface FailureInfo { phase: FixPhase; message: string; lines: string[] }
export type PreparedFix = { ok: true; input: FixInput; fullJavaList: string[] | null; basis: string };

export const NO_SETTINGS: Failure = { ok: false, error: 'no-settings', message: 'Informe a chave de API no passo 4.' };

export async function prepareFixInput(failure: FailureInfo): Promise<PreparedFix | Failure> {
  const context = await preparePlanContext();
  if (!context.ok) {
    return context;
  }
  return {
    ok: true,
    basis: context.basis,
    fullJavaList: context.fullJavaList,
    input: {
      ...context.input, phase: failure.phase, executedSteps: getExecutionReport(),
      logExcerpt: buildLogExcerpt(failure.lines), failureMessage: failure.message,
    },
  };
}

export function buildFixPreview(prepared: PreparedFix, logLabel: string): PreviewResponse {
  const messages = buildFixMessages(prepared.input);
  const preset = AI_PROVIDER_PRESETS[getSettingsWithKey()?.providerId ?? 'gemini'];
  return {
    ok: true,
    preview: {
      providerLabel: preset.label,
      usesDataForTraining: preset.usesDataForTraining,
      items: [
        `${logLabel} (${prepared.input.logExcerpt.length} linhas, até 300, credenciais mascaradas)`,
        'Plano executado e resultado de cada passo',
        'Os mesmos fatos do plano: projeto, IntelliJ e varredura',
      ],
      maskedCount: messages.maskedCount,
      payload: messages.user,
    },
  };
}

export interface FixRequestOptions { logName: string; idPrefix: string }

// Devolve o plano de correção validado, sem registrá-lo: cada chamador decide como aprová-lo.
export async function requestFixPlan(settings: AiSettings, prepared: PreparedFix, options: FixRequestOptions): Promise<PlanResponse> {
  const messages = buildFixMessages(prepared.input);
  const context = { ...prepared.input, sdkmanJavaVersions: prepared.fullJavaList, home: os.homedir() };
  const result = await requestValidatedPlan({
    settings, system: messages.system, user: messages.user, schemaName: 'fix_plan', schema: FIX_SCHEMA,
    validate: (raw) => validateFixPlan(raw, context),
  });
  writeJsonLog(options.logName, { userMessage: messages.user, ...result.log, ok: result.ok });
  if (!result.ok) {
    return { ok: false, error: result.ai?.error ?? 'invalid-plan', message: result.message };
  }
  const plan: GeneratedPlan = {
    id: randomUUID(), basedOn: prepared.basis, kind: 'fix', diagnosis: result.plan.diagnosis,
    steps: buildPlanSteps(result.plan.steps, options.idPrefix), alreadyOk: result.plan.alreadyOk, warnings: result.plan.warnings,
  };
  return { ok: true, plan };
}
