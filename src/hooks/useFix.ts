// Estado do passo 7: pedir correção à IA (1 tentativa), aplicar, rodar de novo e decidir o relatório.
import { useEffect, useState } from 'react';
import type { FixStatus } from '../../shared/run';
import { fixService } from '../services/setupServices';
import type { useAppRun } from './useAppRun';
import { useExecution } from './useExecution';
import { usePlan } from './usePlan';

export function useFix(run: ReturnType<typeof useAppRun>) {
  const plan = usePlan('fix');
  const execution = useExecution(plan.approved);
  const [status, setStatus] = useState<FixStatus | null>(null);
  const [declined, setDeclined] = useState(false);
  const [runsAtApproval, setRunsAtApproval] = useState<number | null>(null);

  // O limite de tentativas mora no main: relê a cada novo resultado do run.
  useEffect(() => {
    void fixService.status().then((response) => ('canFix' in response ? setStatus(response) : setStatus(null)));
  }, [run.outcome, plan.plan]);

  const approve = async () => {
    setRunsAtApproval(run.runs);
    await plan.approve();
  };

  const outcome = run.outcome;
  const fixApplied = execution.summary?.allDone === true;
  const rerunDone = fixApplied && runsAtApproval !== null && run.runs > runsAtApproval && run.phase.kind === 'done';
  const noMoreFix = status !== null && !status.canFix && !plan.plan;
  const reportReady = outcome !== null && (outcome.ok || declined || rerunDone || noMoreFix);

  return { plan, execution, status, fixApplied, reportReady, approve, decline: () => setDeclined(true) };
}
