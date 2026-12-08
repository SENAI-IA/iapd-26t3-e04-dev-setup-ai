// Pede um plano à IA e valida; se a validação falhar, devolve os erros à IA e tenta de novo.
import type { AiResult } from '../ai';
import { createAiProvider, type AiSettings } from '../ai';
import { parseJson, type ValidationResult } from './planValidation';

export const MAX_PLAN_RETRIES = 2;

export interface PlannerRequest<T> {
  settings: AiSettings;
  system: string;
  user: string;
  schemaName: string;
  schema: Record<string, unknown>;
  validate: (raw: unknown) => ValidationResult<T>;
}

export interface PlannerLog {
  rawResponses: string[];
  validationErrors: string[][];
}

export type PlannerResult<T> =
  | { ok: true; plan: T; log: PlannerLog }
  | { ok: false; ai?: Extract<AiResult, { ok: false }>; message: string; log: PlannerLog };

export async function requestValidatedPlan<T>(request: PlannerRequest<T>): Promise<PlannerResult<T>> {
  const provider = createAiProvider(request.settings);
  const log: PlannerLog = { rawResponses: [], validationErrors: [] };
  let user = request.user;

  for (let attempt = 0; attempt <= MAX_PLAN_RETRIES; attempt += 1) {
    const response = await provider.generateJson({
      system: request.system, user, schemaName: request.schemaName, schema: request.schema,
    });
    if (!response.ok) {
      return { ok: false, ai: response, message: response.message, log };
    }
    log.rawResponses.push(response.text);
    const validated = request.validate(parseJson(response.text));
    if (validated.ok) {
      return { ok: true, plan: validated.plan, log };
    }
    log.validationErrors.push(validated.errors);
    user = `${request.user}\n\nSua resposta anterior foi recusada pelo validador. Corrija estes erros:\n- ${validated.errors.join('\n- ')}`;
  }
  return {
    ok: false,
    message: `A IA não gerou um plano válido depois de ${MAX_PLAN_RETRIES} correções. Tente gerar de novo ou troque de modelo.`,
    log,
  };
}
