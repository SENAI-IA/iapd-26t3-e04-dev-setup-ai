// Passo 7: pede à IA diagnóstico e plano de correção a partir do log, com o mesmo catálogo
// e o mesmo validador do plano. No máximo MAX_FIX_ATTEMPTS correções (spec 06, DD-10).
import type { PlanResponse, PreviewResponse } from '../../../shared/plan';
import { MAX_FIX_ATTEMPTS, type FixStatus } from '../../../shared/run';
import { getSettingsWithKey } from '../aiSettings';
import { registerGeneratedPlan } from '../plan';
import { getLastRun } from '../run';
import { buildFixPreview, NO_SETTINGS, prepareFixInput, requestFixPlan, type PreparedFix } from './fixRequest';

let attemptsUsed = 0;

export function getFixStatus(): FixStatus {
  const outcome = getLastRun().outcome;
  return { attemptsUsed, canFix: attemptsUsed < MAX_FIX_ATTEMPTS && outcome !== null && !outcome.ok };
}

async function prepareRunFix(): Promise<PreparedFix | Extract<PlanResponse, { ok: false }>> {
  const { outcome, lines } = getLastRun();
  if (!outcome || outcome.ok) {
    return { ok: false, error: 'missing-context', message: 'Só há correção quando a aplicação não sobe.' };
  }
  return prepareFixInput({ phase: 'run', message: outcome.message, lines });
}

export async function previewFixPayload(): Promise<PreviewResponse> {
  const prepared = await prepareRunFix();
  return prepared.ok ? buildFixPreview(prepared, 'Log da execução') : prepared;
}

export async function generateFix(): Promise<PlanResponse> {
  if (!getFixStatus().canFix) {
    return { ok: false, error: 'limit-reached', message: `O limite de ${MAX_FIX_ATTEMPTS} correção automática já foi usado.` };
  }
  const settings = getSettingsWithKey();
  if (!settings) {
    return NO_SETTINGS;
  }
  const prepared = await prepareRunFix();
  if (!prepared.ok) {
    return prepared;
  }
  const response = await requestFixPlan(settings, prepared, { logName: 'fix', idPrefix: 'fix' });
  if (response.ok) {
    attemptsUsed += 1;
    registerGeneratedPlan(response.plan);
  }
  return response;
}
