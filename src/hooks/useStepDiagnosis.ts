// Estado do diagnóstico da IA para um passo que falhou: consentimento, geração, revisão e aplicação.
// O main decide qual passo é corrigido; aqui só vai o id do diagnóstico aprovado (spec 04, DD-11).
import { useState } from 'react';
import type { AiPayloadPreview, GeneratedPlan } from '../../shared/plan';
import { executionService } from '../services/setupServices';

export function useStepDiagnosis() {
  const [stepId, setStepId] = useState<string | null>(null);
  const [preview, setPreview] = useState<AiPayloadPreview | null>(null);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Os dados enviados mudam a cada falha (log novo): o consentimento é pedido em todo diagnóstico.
  const request = async (failedStepId: string) => {
    setStepId(failedStepId);
    setPlan(null);
    setError(null);
    setBusy(true);
    const response = await executionService.fixPreview(failedStepId);
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setPreview(response.preview);
  };

  const confirm = async () => {
    if (!stepId) {
      return;
    }
    setPreview(null);
    setBusy(true);
    const response = await executionService.fixGenerate(stepId);
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setPlan(response.plan);
  };

  const toggleStep = (id: string) => setPlan((current) => current && {
    ...current,
    steps: current.steps.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
  });

  const apply = async () => {
    if (!plan) {
      return;
    }
    setBusy(true);
    const response = await executionService.fixApply(plan.id, plan.steps.filter((s) => s.enabled).map((s) => s.id));
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setPlan(null);
  };

  return { stepId, preview, plan, busy, error, request, confirm, cancel: () => setPreview(null), toggleStep, apply };
}
