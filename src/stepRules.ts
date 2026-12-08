// Regras de avanço por passo e a frase do que falta. O tipo Record exige uma regra por StepId.
import type { ExecutionSummary } from '../shared/execution';
import type { IdeCheckResult } from '../shared/ide';
import { planBasis, type ApprovedPlan } from '../shared/plan';
import type { RunOutcome } from '../shared/run';
import type { ScanResult } from '../shared/scan';
import type { SelectedProject } from '../shared/types';
import type { StepId } from './steps';

export interface WizardContext {
  project: SelectedProject | null;
  ide: IdeCheckResult | null;
  scan: ScanResult | null;
  plan: ApprovedPlan | null;
  execution: ExecutionSummary | null;
  run: RunOutcome | null;
  reportReady: boolean;
}

const hasSdkman = (scan: ScanResult) => scan.tools.sdkman.path !== null;

// Plano vale só para o projeto, a verificação e a varredura em que foi gerado.
function isPlanCurrent(ctx: WizardContext): boolean {
  if (!ctx.plan || !ctx.project || !ctx.ide || !ctx.scan) {
    return false;
  }
  return ctx.plan.basedOn === planBasis(ctx.project.path, ctx.ide.projectPath, ctx.scan.collectedAt);
}

// Frase do que falta no passo 2, na ordem em que o dev deve resolver (spec 07, DD-10).
export function describeIdeBlocker(ctx: WizardContext): string | null {
  const ide = ctx.ide;
  if (!ide) {
    return 'Clique em Verificar IntelliJ.';
  }
  if (ide.projectPath !== ctx.project?.path) {
    return 'O projeto mudou. Verifique o IntelliJ de novo.';
  }
  if (!ide.installed) {
    return 'Instale o IntelliJ IDEA Ultimate 2025.2 ou superior e verifique de novo.';
  }
  if (ide.installed.edition !== 'ultimate') {
    return 'A edição Community não é suportada. Instale o IntelliJ Ultimate.';
  }
  if (!ide.supportsMcp) {
    return 'Atualize o IntelliJ para 2025.2 ou superior.';
  }
  if (!ide.running || !ide.projectOpen) {
    return 'Abra o projeto no IntelliJ, aguarde carregar e verifique de novo.';
  }
  return ide.mcp === 'active' ? null : 'Ative o MCP Server no IntelliJ e verifique de novo.';
}

export const blockerByStep: Record<StepId, (ctx: WizardContext) => string | null> = {
  projeto: (ctx) => {
    if (!ctx.project) {
      return 'Selecione a pasta do projeto.';
    }
    return ctx.project.isMaven ? null : 'Escolha a pasta raiz de um projeto Maven (com pom.xml).';
  },
  ide: describeIdeBlocker,
  varredura: (ctx) => {
    if (!ctx.scan) {
      return 'Clique em Iniciar varredura.';
    }
    return hasSdkman(ctx.scan) ? null : 'Instale o SDKMAN e varra de novo.';
  },
  plano: (ctx) => (isPlanCurrent(ctx) ? null : 'Gere e aprove o plano.'),
  instalacao: (ctx) =>
    ctx.execution?.allDone && ctx.execution.planId === ctx.plan?.id ? null : 'Conclua (ou pule) todos os passos do plano.',
  execucao: (ctx) => (ctx.run ? null : 'Rode a aplicação no IntelliJ.'),
  validacao: (ctx) => (ctx.reportReady ? null : 'Conclua a validação para ver o relatório.'),
};

export const canAdvanceByStep = (stepId: StepId, ctx: WizardContext): boolean => blockerByStep[stepId](ctx) === null;
