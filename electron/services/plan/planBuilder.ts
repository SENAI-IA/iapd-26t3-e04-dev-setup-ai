// Junta cada passo validado com o catálogo: risco, sudo e verificação vêm daqui, não da IA (DD-3).
import { CATALOG, describeVerification } from '../../../shared/catalog';
import type { AiPlanStep, PlanStep } from '../../../shared/plan';

export function buildPlanSteps(steps: AiPlanStep[], prefix: string): PlanStep[] {
  return steps.map((step, index) => ({
    ...step,
    id: `${prefix}-${index + 1}`,
    requiresSudo: CATALOG[step.action].requiresSudo,
    risk: CATALOG[step.action].risk,
    verification: describeVerification(step.action, step.params),
    enabled: true,
  }));
}
