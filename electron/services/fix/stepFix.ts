// Diagnóstico de um passo da instalação (passo 5) que falhou: a IA lê a saída do passo e propõe
// correção com ações do catálogo ou, sem ação segura, uma instrução manual para o dev (spec 04, DD-11).
import { MAX_DIAGNOSES_PER_STEP, type ExecCommandResponse } from '../../../shared/execution';
import type { GeneratedPlan, PlanResponse, PreviewResponse } from '../../../shared/plan';
import { getSettingsWithKey } from '../aiSettings';
import { applyStepFix, countDiagnosis, getStepFailure, hasDiagnosesLeft, type StepFailure } from '../execution/runner';
import { buildFixPreview, NO_SETTINGS, prepareFixInput, requestFixPlan, type PreparedFix } from './fixRequest';

type Failure = Extract<PlanResponse, { ok: false }>;

// Diagnósticos gerados e ainda não aplicados: aplicar só vale para um deles, e o passo vem daqui, não da tela.
const pending = new Map<string, { failedStepId: string; plan: GeneratedPlan }>();

function loadFailure(stepId: string): { ok: true; failure: StepFailure } | Failure {
  const failure = getStepFailure(stepId);
  if (!failure) {
    return { ok: false, error: 'missing-context', message: 'Só há diagnóstico para um passo que falhou.' };
  }
  if (!hasDiagnosesLeft(failure)) {
    return {
      ok: false, error: 'limit-reached',
      message: `O limite de ${MAX_DIAGNOSES_PER_STEP} diagnósticos deste passo já foi usado. Resolva o problema descrito, reexecute ou pule o passo.`,
    };
  }
  return { ok: true, failure };
}

async function prepareStepFix(failure: StepFailure): Promise<PreparedFix | Failure> {
  return prepareFixInput({
    phase: 'step',
    message: `Passo "${failure.step.title}" (${failure.step.action}) falhou: ${failure.message}`,
    lines: failure.lines,
  });
}

export async function previewStepFix(stepId: string): Promise<PreviewResponse> {
  const loaded = loadFailure(stepId);
  if (!loaded.ok) {
    return loaded;
  }
  const prepared = await prepareStepFix(loaded.failure);
  return prepared.ok ? buildFixPreview(prepared, 'Saída do passo que falhou') : prepared;
}

export async function generateStepFix(stepId: string): Promise<PlanResponse> {
  const loaded = loadFailure(stepId);
  if (!loaded.ok) {
    return loaded;
  }
  const settings = getSettingsWithKey();
  if (!settings) {
    return NO_SETTINGS;
  }
  const prepared = await prepareStepFix(loaded.failure);
  if (!prepared.ok) {
    return prepared;
  }
  // O prefixo muda a cada diagnóstico para os ids dos passos de correção nunca se repetirem.
  const idPrefix = `sfix${loaded.failure.diagnosesUsed + 1}`;
  const response = await requestFixPlan(settings, prepared, { logName: 'stepfix', idPrefix });
  if (response.ok) {
    countDiagnosis(stepId);
    pending.set(response.plan.id, { failedStepId: stepId, plan: response.plan });
  }
  return response;
}

export function applyGeneratedStepFix(planId: string, enabledStepIds: string[]): ExecCommandResponse {
  const entry = pending.get(planId);
  if (!entry) {
    return { ok: false, message: 'Este diagnóstico não é mais o atual. Peça o diagnóstico de novo.' };
  }
  const steps = entry.plan.steps.map((s) => ({ ...s, enabled: enabledStepIds.includes(s.id) }));
  const response = applyStepFix(entry.failedStepId, steps);
  if (response.ok) {
    pending.delete(planId);
  }
  return response;
}
