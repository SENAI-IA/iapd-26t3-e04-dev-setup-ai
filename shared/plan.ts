// Contrato do plano (passo 4) e do plano de correção (passo 7).
import type { ActionParam, ActionType, Risk } from './catalog';
import type { AiErrorCode } from './aiProviders';
import type { ScriptErrorCode } from './ide';

// O que a IA devolve: só ação, parâmetros e justificativa.
export interface AiPlanStep {
  action: ActionType;
  params: ActionParam[];
  title: string;
  reason: string;
}

export interface AiPlan {
  steps: AiPlanStep[];
  alreadyOk: { item: string; reason: string }[];
  warnings: string[];
}

export interface AiFixPlan extends AiPlan {
  diagnosis: string;
}

// Passo montado no main a partir do catálogo.
export interface PlanStep extends AiPlanStep {
  id: string;
  requiresSudo: boolean;
  risk: Risk;
  verification: string;
  enabled: boolean;
}

export interface GeneratedPlan {
  id: string;
  basedOn: string;
  kind: 'setup' | 'fix';
  steps: PlanStep[];
  alreadyOk: { item: string; reason: string }[];
  warnings: string[];
  diagnosis?: string;
}

export interface ApprovedPlan {
  id: string;
  basedOn: string;
  kind: 'setup' | 'fix';
  steps: PlanStep[];
}

// Resumo do que será enviado à IA, para o diálogo de consentimento.
export interface AiPayloadPreview {
  providerLabel: string;
  usesDataForTraining: boolean;
  items: string[];
  maskedCount: number;
  payload: string;                   // texto exato enviado como mensagem do usuário
}

export type PlanErrorCode = AiErrorCode | ScriptErrorCode | 'no-settings' | 'missing-context' | 'invalid-plan' | 'limit-reached';

export type PlanResponse =
  | { ok: true; plan: GeneratedPlan }
  | { ok: false; error: PlanErrorCode; message: string };

export type PreviewResponse =
  | { ok: true; preview: AiPayloadPreview }
  | { ok: false; error: PlanErrorCode; message: string };

export type ApproveResponse =
  | { ok: true; plan: ApprovedPlan }
  | { ok: false; message: string };

// Base do plano: se projeto, verificação do IntelliJ ou varredura mudarem, o plano vale menos.
export function planBasis(projectPath: string, ideProjectPath: string, scanCollectedAt: string): string {
  return `${projectPath}|${ideProjectPath}|${scanCollectedAt}`;
}
