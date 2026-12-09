// Estado do passo 5: status de cada passo, saída em tempo real e pedidos ao dev (formulário, confirmação).
import { useEffect, useMemo, useRef, useState } from 'react';
import { DONE_STATUSES, type EnvField, type ExecEvent, type ExecutionSummary, type StepStatus } from '../../shared/execution';
import type { ApprovedPlan } from '../../shared/plan';
import { withInsertedSteps, type InsertedSteps } from '../../shared/stepList';
import { executionService } from '../services/setupServices';
import { useStepDiagnosis } from './useStepDiagnosis';

const MAX_OUTPUT_LINES = 500;

export interface StepState { status: StepStatus; message?: string }

// Falhas seguidas por passo: conta cada falha e zera quando o passo termina bem ou é pulado.
function updateFailures(current: Record<string, number>, stepId: string, status: StepStatus): Record<string, number> {
  if (status === 'failed') {
    return { ...current, [stepId]: (current[stepId] ?? 0) + 1 };
  }
  return DONE_STATUSES.includes(status) ? Object.fromEntries(Object.entries(current).filter(([id]) => id !== stepId)) : current;
}

export function useExecution(plan: ApprovedPlan | null) {
  const [steps, setSteps] = useState<Record<string, StepState>>({});
  const [output, setOutput] = useState<string[]>([]);
  const [envRequest, setEnvRequest] = useState<{ stepId: string; fields: EnvField[] } | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<{ stepId: string; instruction: string } | null>(null);
  const [sudoNotice, setSudoNotice] = useState<string | null>(null);
  const [summary, setSummary] = useState<ExecutionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inserted, setInserted] = useState<InsertedSteps[]>([]);
  const [failures, setFailures] = useState<Record<string, number>>({});
  const diagnosis = useStepDiagnosis();
  // Ids dos passos de correção da IA. É ref porque o evento 'steps-added' e os status desses passos
  // chegam em sequência: o filtro precisa enxergar os ids antes de o React renderizar de novo.
  const insertedIds = useRef(new Set<string>());

  // Plano novo (ou outro): descarta correções e contagem de falhas do plano anterior.
  useEffect(() => {
    insertedIds.current.clear();
    setInserted([]);
    setFailures({});
  }, [plan?.id]);

  // Assina os eventos do executor no main (mundo externo); cancela ao desmontar.
  // Só aceita eventos dos passos deste plano: setup (passo 5) e correção (passo 7) usam hooks separados.
  useEffect(() => executionService.onEvent((event: ExecEvent) => {
    if (event.type === 'finished') {
      if (event.planId === plan?.id) {
        setSummary({ planId: event.planId, allDone: event.allDone });
      }
      return;
    }
    if (event.type === 'steps-added') {
      if (event.planId === plan?.id) {
        event.steps.forEach((s) => insertedIds.current.add(s.id));
        setInserted((current) => [...current, { beforeStepId: event.beforeStepId, steps: event.steps }]);
      }
      return;
    }
    if (!plan?.steps.some((s) => s.id === event.stepId) && !insertedIds.current.has(event.stepId)) {
      return;
    }
    if (event.type === 'status') {
      setSteps((current) => ({ ...current, [event.stepId]: { status: event.status, message: event.message } }));
      setFailures((current) => updateFailures(current, event.stepId, event.status));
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
    setFailures({});
    setInserted([]);
    insertedIds.current.clear();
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

  // Passos marcados do plano, com as correções da IA inseridas antes do passo que falhou.
  const stepList = useMemo(() => (plan ? withInsertedSteps(plan.steps, inserted).filter((s) => s.enabled) : []), [plan, inserted]);
  const isRunning = Object.values(steps).some((s) => ['checking', 'running', 'waiting-user'].includes(s.status));
  // Resumo vale só para o plano atual: aprovar outro plano zera o progresso.
  const currentSummary = summary && plan && summary.planId === plan.id ? summary : null;

  return {
    steps, stepList, failures, diagnosis, output, envRequest, confirmRequest, sudoNotice, summary: currentSummary, error, isRunning,
    start,
    retry: (stepId: string) => void handle(executionService.retry(stepId)),
    skip: (stepId: string) => void handle(executionService.skip(stepId)),
    confirm: (stepId: string) => void handle(executionService.confirm(stepId)),
    cancel: () => void handle(executionService.cancel()),
    submitEnv,
  };
}
