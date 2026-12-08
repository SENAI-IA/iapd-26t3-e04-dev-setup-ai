// Junta o estado de todos os passos e monta o WizardContext usado pelas regras de avanço.
import { useState } from 'react';
import type { WizardContext } from '../stepRules';
import { logsService } from '../services/setupServices';
import { useAppRun } from './useAppRun';
import { useExecution } from './useExecution';
import { useFix } from './useFix';
import { useIdeCheck, useScan } from './useMachineChecks';
import { useAiSettings, usePlan } from './usePlan';
import { useProjectSelection } from './useProjectSelection';

export function useSetupFlow() {
  const [startedAt] = useState(() => Date.now());
  const projectSelection = useProjectSelection();
  const ide = useIdeCheck();
  const scan = useScan();
  const ai = useAiSettings();
  const plan = usePlan('setup');
  const execution = useExecution(plan.approved);
  const run = useAppRun();
  const fix = useFix(run);

  const context: WizardContext = {
    project: projectSelection.project,
    ide: ide.result,
    scan: scan.result,
    plan: plan.approved,
    execution: execution.summary,
    run: run.outcome,
    reportReady: fix.reportReady,
  };

  return {
    context, projectSelection, ide, scan, ai, plan, execution, run, fix, startedAt,
    openLogs: () => void logsService.open(),
  };
}

export type SetupFlow = ReturnType<typeof useSetupFlow>;
