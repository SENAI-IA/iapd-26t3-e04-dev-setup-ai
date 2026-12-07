// Regras de avanço por passo. O tipo Record exige uma regra para cada StepId.
import type { SelectedProject } from '../shared/types';
import type { StepId } from './steps';

export interface WizardContext {
  project: SelectedProject | null;
}

export const canAdvanceByStep: Record<StepId, (ctx: WizardContext) => boolean> = {
  projeto: (ctx) => ctx.project !== null,
  ide: () => true,
  varredura: () => true,
  plano: () => true,
  instalacao: () => true,
  execucao: () => true,
  validacao: () => true,
};
