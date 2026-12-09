// Lista de passos exibida no passo 5: os passos do plano com as correções da IA inseridas
// antes do passo que falhou. Função pura, usada pela tela (spec 04, DD-11).
import type { PlanStep } from './plan';

export interface InsertedSteps {
  beforeStepId: string;
  steps: PlanStep[];
}

export function withInsertedSteps(steps: PlanStep[], inserted: InsertedSteps[]): PlanStep[] {
  return steps.flatMap((step) => {
    const before = inserted.filter((group) => group.beforeStepId === step.id).flatMap((group) => group.steps);
    // Um passo de correção também pode falhar e ganhar o próprio diagnóstico.
    return [...withInsertedSteps(before, inserted), step];
  });
}
