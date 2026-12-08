// Conteúdo de cada passo do wizard: mapa StepId → componente (sem `if` por id no App).
import type { ReactNode } from 'react';
import ExecutionView from './components/ExecutionView';
import FixView from './components/FixView';
import IdeStatus from './components/IdeStatus';
import PlanStepView from './components/PlanStepView';
import ProjectPicker from './components/ProjectPicker';
import RunView from './components/RunView';
import ScanReport from './components/ScanReport';
import { Alert } from './components/ui';
import type { SetupFlow } from './hooks/useSetupFlow';
import type { StepId } from './steps';

export function renderStepContent(flow: SetupFlow): Record<StepId, () => ReactNode> {
  const { projectSelection: selection, ide, scan, plan, execution, run, fix } = flow;
  return {
    projeto: () => (
      <ProjectPicker project={selection.project} selecting={selection.selecting} error={selection.error} onSelect={selection.select} />
    ),
    ide: () => (
      <IdeStatus result={ide.result} checking={ide.checking} error={ide.error} openedHint={ide.openedHint}
        onCheck={ide.check} onOpenProject={ide.openProject} />
    ),
    varredura: () => <ScanReport result={scan.result} running={scan.running} error={scan.error} onRun={scan.run} />,
    plano: () => <PlanStepView ai={flow.ai} plan={plan} />,
    instalacao: () => (plan.approved
      ? <ExecutionView plan={plan.approved} execution={execution} onOpenLogs={flow.openLogs} />
      : <Alert tone="info">Aprove o plano no passo 4 primeiro.</Alert>),
    execucao: () => <RunView run={run} />,
    validacao: () => (
      <FixView run={run} fix={fix} onOpenLogs={flow.openLogs} report={{
        scan: scan.result, setupPlan: plan.approved, setupSteps: execution.steps, elapsedMs: Date.now() - flow.startedAt,
      }} />
    ),
  };
}
