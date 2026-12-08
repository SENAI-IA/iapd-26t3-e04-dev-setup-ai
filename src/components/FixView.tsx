// Passo 7: relatório se subiu; senão, correção da IA → aplicar → rodar de novo → relatório.
import { MAX_FIX_ATTEMPTS } from '../../shared/run';
import type { useAppRun } from '../hooks/useAppRun';
import type { useFix } from '../hooks/useFix';
import ConsentDialog from './ConsentDialog';
import ExecutionView from './ExecutionView';
import FinalReport, { type ReportData } from './FinalReport';
import PlanReview from './PlanReview';
import RunView from './RunView';
import { Alert } from './ui';

interface FixViewProps {
  run: ReturnType<typeof useAppRun>;
  fix: ReturnType<typeof useFix>;
  report: Omit<ReportData, 'outcome' | 'fixPlan' | 'fixApplied'>;
  onOpenLogs: () => void;
}

function FixRequest({ fix }: { fix: FixViewProps['fix'] }) {
  const plan = fix.plan;
  return (
    <>
      <Alert tone="info">A aplicação não subiu. A IA pode ler o log e propor {MAX_FIX_ATTEMPTS} correção.</Alert>
      {plan.error && <Alert>{plan.error}</Alert>}
      {plan.preview && <ConsentDialog preview={plan.preview} onConfirm={plan.confirmConsent} onCancel={plan.cancelConsent} />}
      <div className="step-content__actions">
        <button type="button" className="btn btn--primary" onClick={plan.requestGenerate} disabled={plan.busy || !fix.status?.canFix}>
          {plan.busy ? 'Analisando o log…' : 'Pedir correção à IA'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={fix.decline}>Encerrar sem corrigir</button>
      </div>
    </>
  );
}

function FixView({ run, fix, report, onOpenLogs }: FixViewProps) {
  const outcome = run.outcome;
  const plan = fix.plan;
  if (!outcome) {
    return <Alert tone="info">Rode a aplicação no passo 6 primeiro.</Alert>;
  }
  if (fix.reportReady) {
    const data: ReportData = { ...report, outcome, fixPlan: plan.plan, fixApplied: fix.fixApplied };
    return <FinalReport data={data} onOpenLogs={onOpenLogs} />;
  }
  return (
    <div className="step-content">
      {!plan.plan && <FixRequest fix={fix} />}
      {plan.plan && !plan.approved && (
        <PlanReview plan={plan.plan} approved={plan.approved} dependencyWarnings={plan.warnings} busy={plan.busy}
          onToggle={plan.toggleStep} onApprove={fix.approve} />
      )}
      {plan.approved && !fix.fixApplied && <ExecutionView plan={plan.approved} execution={fix.execution} onOpenLogs={onOpenLogs} />}
      {fix.fixApplied && <RunView run={run} label="Rodar de novo" />}
    </div>
  );
}

export default FixView;
