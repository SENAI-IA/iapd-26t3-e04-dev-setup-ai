// Estado do passo 5: status de cada passo, saída em tempo real e pedidos ao dev (formulário, confirmação).
import { useEffect, useState } from 'react';
import type { EnvField, ExecEvent, ExecutionSummary, StepStatus } from '../../shared/execution';
import type { ApprovedPlan } from '../../shared/plan';
import { executionService } from '../services/setupServices';

const MAX_OUTPUT_LINES = 500;

export interface StepState { status: StepStatus; message?: string }

export function useExecution(plan: ApprovedPlan | null) {
  const [steps, setSteps] = useState<Record<string, StepState>>({});
  const [output, setOutput] = useState<string[]>([]);
  const [envRequest, setEnvRequest] = useState<{ stepId: string; fields: EnvField[] } | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<{ stepId: string; instruction: string } | null>(null);
  const [sudoNotice, setSudoNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<ExecutionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Assina os eventos do executor no main (mundo externo); cancela ao desmontar.
  // Só aceita eventos dos passos deste plano: setup (passo 5) e correção (passo 7) usam hooks separados.
  useEffect(() => executionService.onEvent((event: ExecEvent) => {
    if (event.type === 'finished') {
      if (event.planId === plan?.id) {
        setSummary({ planId: event.planId, allDone: event.allDone });
      }
      return;
    }
    if (!plan?.steps.some((s) => s.id === event.stepId)) {
      return;
    }
    if (event.type === 'status') {
      setSteps((current) => ({ ...current, [event.stepId]: { status: event.status, message: event.message } }));
      if (event.status !== 'waiting-user') {
        setEnvRequest(null);
        setConfirmRequest(null);
      }
    } else if (event.type === 'output') {
      setOutput((lines) => [...lines, event.line].slice(-MAX_OUTPUT_LINES));
    } else if (event.type === 'need-env') {
      setEnvRequest({ stepId: event.stepId, fields: event.fields });
    } else if (event.type === 'need-confirm') {
      setConfirmRequest({ stepId: event.stepId, instruction: event.instruction });
    } else {
      setSudoNotice(event.command);
    }
  }), [plan]);

  const handle = async (call: Promise<{ ok: boolean; message?: string }>) => {
    const response = await call;
    setError(response.ok ? null : response.message ?? 'Falha ao executar o comando.');
  };

  const start = () => {
    if (!plan) {
      return;
    }
    setSteps({});
    setOutput([]);
    setSummary(null);
    setSudoNotice(null);
    void handle(executionService.start(plan.id));
  };

  const submitEnv = (values: Record<string, string>) => {
    if (envRequest) {
      void handle(executionService.submitEnv(envRequest.stepId, values));
      setEnvRequest(null);
    }
  };

  const isRunning = Object.values(steps).some((s) => ['checking', 'running', 'waiting-user'].includes(s.status));
  // Resumo vale só para o plano atual: aprovar outro plano zera o progresso.
  const currentSummary = summary && plan && summary.planId === plan.id ? summary : null;

  return {
    steps, output, envRequest, confirmRequest, sudoNotice, summary: currentSummary, error, isRunning,
    start,
    retry: (stepId: string) => void handle(executionService.retry(stepId)),
    skip: (stepId: string) => void handle(executionService.skip(stepId)),
    confirm: (stepId: string) => void handle(executionService.confirm(stepId)),
    cancel: () => void handle(executionService.cancel()),
    submitEnv,
  };
}
