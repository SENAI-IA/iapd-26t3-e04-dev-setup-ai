// Passo 4: junta fatos do projeto, IntelliJ e varredura, pede o plano à IA, valida e guarda.
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import { AI_PROVIDER_PRESETS } from '../../../shared/aiProviders';
import { planBasis, type ApprovedPlan, type ApproveResponse, type GeneratedPlan, type PlanResponse, type PreviewResponse } from '../../../shared/plan';
import { getSettingsWithKey } from '../aiSettings';
import { getLastIdeCheck } from '../ide';
import { writeJsonLog } from '../logs';
import { getSelectedProjectPath } from '../project';
import { getLastScan } from '../scan';
import { requestValidatedPlan } from './aiPlanner';
import { readProjectFacts } from './facts';
import { buildPlanMessages, type PromptInput } from './planPrompt';
import { buildPlanSteps } from './planBuilder';
import { PLAN_SCHEMA } from './planSchema';
import { validatePlan } from './planValidation';
import { listJavaVersions, versionsForMajor } from './sdkmanVersions';

// Planos gerados nesta sessão (setup e correção), por id. Aprovar só vale para um deles.
const generatedPlans = new Map<string, GeneratedPlan>();
let approved: ApprovedPlan | null = null;
let setupPlan: ApprovedPlan | null = null;
let prepared: { basis: string; input: PromptInput; fullJavaList: string[] | null } | null = null;

type ContextResult =
  | { ok: true; basis: string; input: PromptInput; fullJavaList: string[] | null }
  | Extract<PlanResponse, { ok: false }>;

export function currentBasis(): string | null {
  const projectPath = getSelectedProjectPath();
  const ide = getLastIdeCheck();
  const scan = getLastScan();
  return projectPath && ide && scan ? planBasis(projectPath, ide.projectPath, scan.collectedAt) : null;
}

export async function preparePlanContext(): Promise<ContextResult> {
  const basis = currentBasis();
  const ide = getLastIdeCheck();
  const scan = getLastScan();
  if (!basis || !ide || !scan) {
    return { ok: false, error: 'missing-context', message: 'Conclua os passos 1 a 3 antes de gerar o plano.' };
  }
  if (prepared?.basis === basis) {
    return { ok: true, ...prepared };
  }
  const facts = await readProjectFacts();
  if (!facts.ok) {
    return facts;
  }
  const fullJavaList = await listJavaVersions();
  const sdkmanJavaVersions = fullJavaList && versionsForMajor(fullJavaList, facts.facts.pom.javaVersion);
  prepared = { basis, input: { facts: facts.facts, ide, scan, sdkmanJavaVersions }, fullJavaList };
  return { ok: true, ...prepared };
}

export async function previewPlanPayload(): Promise<PreviewResponse> {
  const settings = getSettingsWithKey();
  const context = await preparePlanContext();
  if (!context.ok) {
    return context;
  }
  const messages = buildPlanMessages(context.input);
  const preset = AI_PROVIDER_PRESETS[settings?.providerId ?? 'gemini'];
  return {
    ok: true,
    preview: {
      providerLabel: preset.label,
      usesDataForTraining: preset.usesDataForTraining,
      items: [
        'Fatos do pom.xml, .sdkmanrc, Maven wrapper e nomes das variáveis do .env.example (sem valores)',
        'Trechos do README e do compose (até 6 mil e 4 mil caracteres), com segredos mascarados',
        'Resultado da verificação do IntelliJ e da varredura da máquina',
      ],
      maskedCount: messages.maskedCount,
      payload: messages.user,
    },
  };
}

export async function generatePlan(): Promise<PlanResponse> {
  const settings = getSettingsWithKey();
  if (!settings) {
    return { ok: false, error: 'no-settings', message: 'Informe a chave de API do provedor antes de gerar o plano.' };
  }
  const context = await preparePlanContext();
  if (!context.ok) {
    return context;
  }
  const messages = buildPlanMessages(context.input);
  const validationContext = { ...context.input, sdkmanJavaVersions: context.fullJavaList, home: os.homedir() };
  const result = await requestValidatedPlan({
    settings, system: messages.system, user: messages.user, schemaName: 'setup_plan', schema: PLAN_SCHEMA,
    validate: (raw) => validatePlan(raw, validationContext),
  });
  writeJsonLog('plan', { userMessage: messages.user, ...result.log, ok: result.ok });
  if (!result.ok) {
    return { ok: false, error: result.ai?.error ?? 'invalid-plan', message: result.message };
  }
  const warnings = context.fullJavaList ? result.plan.warnings : [...result.plan.warnings, 'Versões do SDKMAN não conferidas (sem internet).'];
  const plan = registerGeneratedPlan({
    id: randomUUID(), basedOn: context.basis, kind: 'setup',
    steps: buildPlanSteps(result.plan.steps, 'setup'), alreadyOk: result.plan.alreadyOk, warnings,
  });
  return { ok: true, plan };
}

export function registerGeneratedPlan(plan: GeneratedPlan): GeneratedPlan {
  generatedPlans.set(plan.id, plan);
  return plan;
}

// Guarda o plano aprovado com os passos que o dev manteve marcados.
export function approvePlan(planId: string, enabledStepIds: string[]): ApproveResponse {
  const candidate = generatedPlans.get(planId);
  if (!candidate || (candidate.kind === 'setup' && candidate.basedOn !== currentBasis())) {
    return { ok: false, message: 'Este plano não é mais o atual. Gere o plano de novo.' };
  }
  approved = {
    id: candidate.id, basedOn: candidate.basedOn, kind: candidate.kind,
    steps: candidate.steps.map((s) => ({ ...s, enabled: enabledStepIds.includes(s.id) })),
  };
  if (approved.kind === 'setup') {
    setupPlan = approved;
  }
  return { ok: true, plan: approved };
}

// Último plano aprovado (setup ou correção): é o que o executor do passo 5 roda.
export function getApprovedPlan(): ApprovedPlan | null {
  return approved;
}

// Plano de setup aprovado: referência da run config, mesmo depois de uma correção.
export function getSetupPlan(): ApprovedPlan | null {
  return setupPlan;
}
