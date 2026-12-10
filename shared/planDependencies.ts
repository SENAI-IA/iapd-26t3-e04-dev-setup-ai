// Dependências entre passos do plano: ao desmarcar um passo, avisa quem precisava dele.
// Função pura, usada pela tela de revisão (spec 04, DD-16). O aviso não bloqueia a aprovação.
import { paramValue } from './catalog';
import type { PlanStep } from './plan';

function providedBy(step: PlanStep): string[] {
  const version = paramValue(step.params, 'version');
  switch (step.action) {
    case 'sdkman.install':
      return [`sdkman:${paramValue(step.params, 'candidate')}:${version}`];
    case 'wildfly.download':
      return [`wildfly:${version}`];
    case 'apt.install':
      return [`apt:${paramValue(step.params, 'package')}`];
    default:
      return [];
  }
}

function neededBy(step: PlanStep): string[] {
  if (step.action === 'ide.setProjectJdk' || step.action === 'maven.build') {
    const match = paramValue(step.params, 'jdkPath').match(/\.sdkman\/candidates\/java\/([^/]+)/);
    return match ? [`sdkman:java:${match[1]}`] : [];
  }
  if (step.action === 'ide.createRunConfig') {
    const match = paramValue(step.params, 'wildflyPath').match(/wildfly-(\d+\.\d+\.\d+\.Final)$/);
    return match ? [`wildfly:${match[1]}`] : [];
  }
  if (step.action === 'docker.addUserToGroup') {
    return ['apt:docker.io'];
  }
  if (step.action === 'docker.composeUp') {
    return ['apt:docker.io', 'apt:docker-compose-v2'];
  }
  if (step.action === 'service.start' || step.action === 'service.stop') {
    return [paramValue(step.params, 'service') === 'docker' ? 'apt:docker.io' : 'apt:postgresql'];
  }
  return [];
}

// Devolve, por id de passo, o aviso de dependência desmarcada.
export function findDependencyWarnings(steps: PlanStep[]): Record<string, string> {
  const disabled = new Map<string, PlanStep>();
  for (const step of steps.filter((s) => !s.enabled)) {
    providedBy(step).forEach((key) => disabled.set(key, step));
  }
  const warnings: Record<string, string> = {};
  for (const step of steps.filter((s) => s.enabled)) {
    const missing = neededBy(step).map((key) => disabled.get(key)).find(Boolean);
    if (missing) {
      warnings[step.id] = `Depende de um passo desmarcado: "${missing.title}".`;
    }
  }
  return warnings;
}
