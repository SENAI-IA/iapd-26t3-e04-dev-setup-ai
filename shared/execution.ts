// Contrato do passo 5 (execução do plano): comandos da tela e eventos do main.
import type { PlanStep } from './plan';

export type StepStatus =
  | 'pending' | 'checking' | 'running' | 'ok' | 'already-ok' | 'failed' | 'skipped' | 'waiting-user';

export const DONE_STATUSES: StepStatus[] = ['ok', 'already-ok', 'skipped'];

export interface EnvField { key: string; secret: boolean; defaultValue: string | null }

export type ExecEvent =
  | { type: 'status'; stepId: string; status: StepStatus; message?: string }
  | { type: 'output'; stepId: string; line: string }                 // já mascarada
  | { type: 'need-env'; stepId: string; fields: EnvField[] }
  | { type: 'need-confirm'; stepId: string; instruction: string }
  | { type: 'sudo-notice'; stepId: string; command: string }
  | { type: 'steps-added'; planId: string; beforeStepId: string; steps: PlanStep[] }  // correção da IA
  | { type: 'finished'; planId: string; allDone: boolean };

export interface ExecutionSummary { planId: string; allDone: boolean }

export type ExecCommandResponse = { ok: true } | { ok: false; message: string };

// Nome de chave que indica segredo: campo do formulário vira tipo senha e o valor é mascarado.
export const SECRET_KEY_PATTERN = /PASSWORD|SECRET|TOKEN|KEY/i;

// Diagnóstico da IA para um passo que falhou: a tela só o oferece depois de algumas falhas seguidas,
// e cada passo tem um número máximo de diagnósticos (cada um custa uma chamada à IA).
export const FAILURES_BEFORE_DIAGNOSIS = 3;
export const MAX_DIAGNOSES_PER_STEP = 2;
