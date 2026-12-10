// Passo 5: executa o plano aprovado, um passo por vez: verificar → executar → verificar.
// Para na primeira falha; o dev reexecuta ou pula. Estado e eventos ficam aqui, no main.
import os from 'node:os';
import { DONE_STATUSES, MAX_DIAGNOSES_PER_STEP, type EnvField, type ExecCommandResponse, type ExecEvent, type StepStatus } from '../../../shared/execution';
import type { ApprovedPlan, PlanStep } from '../../../shared/plan';
import { appendJsonLine, timestampedName } from '../logs';
import { getApprovedPlan } from '../plan';
import { getSelectedProjectPath } from '../project';
import { ACTION_HANDLERS, type ExecContext } from './actions';

type Sink = (event: ExecEvent) => void;

interface Waiter<T> { stepId: string; resolve: (value: T) => void; reject: (error: Error) => void }

let sink: Sink = () => undefined;
let plan: ApprovedPlan | null = null;
let statuses = new Map<string, StepStatus>();
let running = false;
let cancelCurrent: (() => void) | null = null;
let confirmWaiter: Waiter<void> | null = null;
let envWaiter: Waiter<Record<string, string>> | null = null;
let logFile = '';
// Para o diagnóstico da IA: saída e motivo da falha de cada passo, e quantos diagnósticos já foram feitos.
const MAX_STEP_LINES = 200;
let stepLines = new Map<string, string[]>();
let failureMessages = new Map<string, string>();
let diagnoses = new Map<string, number>();

const CANCELLED = 'cancelled-by-user';

export function setExecEventSink(next: Sink): void {
  sink = next;
}

function emit(event: ExecEvent): void {
  sink(event);
  if (event.type !== 'output') {
    appendJsonLine(logFile, { ...event });
  }
}

function rememberLine(stepId: string, line: string): void {
  const lines = stepLines.get(stepId) ?? [];
  lines.push(line);
  stepLines.set(stepId, lines.slice(-MAX_STEP_LINES));
}

function setStatus(stepId: string, status: StepStatus, message?: string): void {
  statuses.set(stepId, status);
  if (status === 'failed') {
    failureMessages.set(stepId, message ?? '');
  }
  emit({ type: 'status', stepId, status, message });
}

const enabledSteps = () => plan?.steps.filter((s) => s.enabled) ?? [];

function contextFor(step: PlanStep, projectPath: string): ExecContext {
  return {
    projectPath,
    home: os.homedir(),
    output: (line) => {
      rememberLine(step.id, line);
      emit({ type: 'output', stepId: step.id, line });
    },
    trackCancel: (cancel) => { cancelCurrent = cancel; },
    notifySudo: (command) => emit({ type: 'sudo-notice', stepId: step.id, command }),
    requestConfirm: (instruction) => new Promise<void>((resolve, reject) => {
      confirmWaiter = { stepId: step.id, resolve, reject };
      setStatus(step.id, 'waiting-user');
      emit({ type: 'need-confirm', stepId: step.id, instruction });
    }),
    requestEnv: (fields: EnvField[]) => new Promise<Record<string, string>>((resolve, reject) => {
      envWaiter = { stepId: step.id, resolve, reject };
      setStatus(step.id, 'waiting-user');
      emit({ type: 'need-env', stepId: step.id, fields });
    }),
  };
}

async function runStep(step: PlanStep, projectPath: string): Promise<boolean> {
  const handler = ACTION_HANDLERS[step.action];
  const ctx = contextFor(step, projectPath);
  appendJsonLine(logFile, { stepId: step.id, action: step.action, params: step.params });
  stepLines.delete(step.id);
  if (handler.check && handler.preCheck !== false) {
    setStatus(step.id, 'checking');
    if (await handler.check(step, ctx)) {
      setStatus(step.id, 'already-ok');
      return true;
    }
  }
  setStatus(step.id, 'running');
  const result = await handler.run(step, ctx);
  if (!result.ok) {
    setStatus(step.id, 'failed', result.message);
    return false;
  }
  if (handler.check) {
    setStatus(step.id, 'checking');
    if (!(await handler.check(step, ctx))) {
      setStatus(step.id, 'failed', 'O comando terminou, mas a verificação não confirmou o resultado.');
      return false;
    }
  }
  setStatus(step.id, 'ok', result.note);
  return true;
}

async function runFrom(index: number): Promise<void> {
  const projectPath = getSelectedProjectPath();
  if (!plan || !projectPath) {
    return;
  }
  running = true;
  const steps = enabledSteps();
  try {
    for (const step of steps.slice(index)) {
      const ok = await runStep(step, projectPath).catch((error: unknown) => {
        const message = error instanceof Error && error.message === CANCELLED ? 'Cancelado pelo dev.' : `Erro inesperado: ${String(error)}`;
        setStatus(step.id, 'failed', message);
        return false;
      });
      if (!ok) {
        return;
      }
    }
  } finally {
    running = false;
    cancelCurrent = null;
  }
  const allDone = steps.every((s) => DONE_STATUSES.includes(statuses.get(s.id) ?? 'pending'));
  emit({ type: 'finished', planId: plan.id, allDone });
}

const busy = (): ExecCommandResponse => ({ ok: false, message: 'Já existe um passo em execução.' });
const indexOf = (stepId: string) => enabledSteps().findIndex((s) => s.id === stepId);

export function startExecution(planId: string): ExecCommandResponse {
  const approved = getApprovedPlan();
  if (!approved || approved.id !== planId) {
    return { ok: false, message: 'Aprove o plano no passo 4 antes de instalar.' };
  }
  if (running) {
    return busy();
  }
  plan = approved;
  statuses = new Map(enabledSteps().map((s) => [s.id, 'pending']));
  stepLines = new Map();
  failureMessages = new Map();
  diagnoses = new Map();
  logFile = timestampedName(`exec-${plan.kind}`, 'jsonl');
  void runFrom(0);
  return { ok: true };
}

export function retryStep(stepId: string): ExecCommandResponse {
  const index = indexOf(stepId);
  if (running || index < 0 || statuses.get(stepId) !== 'failed') {
    return running ? busy() : { ok: false, message: 'Só é possível reexecutar o passo que falhou.' };
  }
  void runFrom(index);
  return { ok: true };
}

export interface StepFailure { step: PlanStep; message: string; lines: string[]; diagnosesUsed: number }

// O que a IA precisa saber de um passo que falhou: o passo, o motivo e a saída dele.
export function getStepFailure(stepId: string): StepFailure | null {
  const step = enabledSteps().find((s) => s.id === stepId);
  if (!step || statuses.get(stepId) !== 'failed') {
    return null;
  }
  return {
    step, message: failureMessages.get(stepId) ?? '', lines: stepLines.get(stepId) ?? [],
    diagnosesUsed: diagnoses.get(stepId) ?? 0,
  };
}

export const hasDiagnosesLeft = (failure: StepFailure) => failure.diagnosesUsed < MAX_DIAGNOSES_PER_STEP;

export function countDiagnosis(stepId: string): void {
  diagnoses.set(stepId, (diagnoses.get(stepId) ?? 0) + 1);
}

// Aplica a correção da IA: os passos entram antes do que falhou e a execução continua dali,
// reexecutando o passo que falhou ao fim (spec 05, DD-11).
export function applyStepFix(failedStepId: string, fixSteps: PlanStep[]): ExecCommandResponse {
  if (running) {
    return busy();
  }
  const index = plan?.steps.findIndex((s) => s.id === failedStepId) ?? -1;
  if (!plan || index < 0 || statuses.get(failedStepId) !== 'failed') {
    return { ok: false, message: 'Só é possível corrigir o passo que falhou.' };
  }
  plan = { ...plan, steps: [...plan.steps.slice(0, index), ...fixSteps, ...plan.steps.slice(index)] };
  const enabledFix = fixSteps.filter((s) => s.enabled);
  enabledFix.forEach((s) => statuses.set(s.id, 'pending'));
  emit({ type: 'steps-added', planId: plan.id, beforeStepId: failedStepId, steps: enabledFix });
  void runFrom(indexOf(enabledFix[0]?.id ?? failedStepId));
  return { ok: true };
}

export function skipStep(stepId: string): ExecCommandResponse {
  const index = indexOf(stepId);
  if (running || index < 0 || statuses.get(stepId) !== 'failed') {
    return running ? busy() : { ok: false, message: 'Só é possível pular o passo que falhou.' };
  }
  setStatus(stepId, 'skipped');
  void runFrom(index + 1);
  return { ok: true };
}

export function confirmManual(stepId: string): ExecCommandResponse {
  if (confirmWaiter?.stepId !== stepId) {
    return { ok: false, message: 'Nenhuma confirmação pendente para este passo.' };
  }
  const waiter = confirmWaiter;
  confirmWaiter = null;
  waiter.resolve();
  return { ok: true };
}

export function submitEnv(stepId: string, values: Record<string, string>): ExecCommandResponse {
  if (envWaiter?.stepId !== stepId) {
    return { ok: false, message: 'Nenhum formulário pendente para este passo.' };
  }
  const waiter = envWaiter;
  envWaiter = null;
  waiter.resolve(values);
  return { ok: true };
}

export function cancelExecution(): ExecCommandResponse {
  cancelCurrent?.();
  [confirmWaiter, envWaiter].forEach((waiter) => waiter?.reject(new Error(CANCELLED)));
  confirmWaiter = null;
  envWaiter = null;
  return { ok: true };
}

// Para a correção (passo 7): o que foi executado e com qual resultado.
export function getExecutionReport(): { step: PlanStep; status: StepStatus | 'not-run' }[] {
  return (plan?.steps ?? []).map((step) => ({ step, status: step.enabled ? statuses.get(step.id) ?? 'pending' : 'not-run' }));
}
