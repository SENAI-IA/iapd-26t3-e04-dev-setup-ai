// Estado do passo 4: configurações de IA, consentimento, geração, revisão e aprovação do plano.
// O mesmo hook serve à correção do passo 7 (kind 'fix'), com outra fonte de geração.
import { useEffect, useMemo, useState } from 'react';
import type { AiPayloadPreview, ApprovedPlan, GeneratedPlan, PlanResponse, PreviewResponse } from '../../shared/plan';
import { findDependencyWarnings } from '../../shared/planDependencies';
import type { AiSettingsInput, AiSettingsPublic } from '../../shared/types';
import type { BridgeFailure } from '../services/bridge';
import { aiSettingsService, fixService, planService } from '../services/setupServices';

export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettingsPublic | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sincroniza com o main uma vez: as configurações moram no disco do app, não no React.
  useEffect(() => {
    void aiSettingsService.get().then((response) => {
      if ('ok' in response) {
        setError(response.message);
        return;
      }
      setSettings(response);
    });
  }, []);

  const save = async (input: AiSettingsInput) => {
    setSaving(true);
    setError(null);
    const response = await aiSettingsService.save(input);
    setSaving(false);
    if ('ok' in response) {
      setError(response.message);
      return;
    }
    setSettings(response);
  };

  return { settings, saving, error, save };
}

interface PlanSource {
  preview: () => Promise<PreviewResponse | BridgeFailure>;
  generate: () => Promise<PlanResponse | BridgeFailure>;
}

const SOURCES: Record<GeneratedPlan['kind'], PlanSource> = {
  setup: { preview: planService.preview, generate: planService.generate },
  fix: { preview: fixService.preview, generate: fixService.generate },
};

export function usePlan(kind: GeneratedPlan['kind']) {
  const source = SOURCES[kind];
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [approved, setApproved] = useState<ApprovedPlan | null>(null);
  const [preview, setPreview] = useState<AiPayloadPreview | null>(null);
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const warnings = useMemo(() => (plan ? findDependencyWarnings(plan.steps) : {}), [plan]);

  const generate = async () => {
    setBusy(true);
    setError(null);
    const response = await source.generate();
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setPlan(response.plan);
    setApproved(null);
  };

  // Primeira geração da sessão: mostra o que será enviado e espera o "Enviar".
  const requestGenerate = async () => {
    if (consented) {
      await generate();
      return;
    }
    setBusy(true);
    setError(null);
    const response = await source.preview();
    setBusy(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setPreview(response.preview);
  };

  const confirmConsent = async () => {
    setConsented(true);
    setPreview(null);
    await generate();
  };

  const toggleStep = (stepId: string) => {
    setApproved(null);
    setPlan((current) => current && {
      ...current,
      steps: current.steps.map((s) => (s.id === stepId ? { ...s, enabled: !s.enabled } : s)),
    });
  };

  const approve = async () => {
    if (!plan) {
      return;
    }
    const response = await planService.approve(plan.id, plan.steps.filter((s) => s.enabled).map((s) => s.id));
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setApproved(response.plan);
  };

  return {
    plan, approved, preview, busy, error, warnings,
    requestGenerate, confirmConsent, cancelConsent: () => setPreview(null), toggleStep, approve,
  };
}
