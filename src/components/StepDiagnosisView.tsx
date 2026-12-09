// Ajuda para o passo que falhou: quantas vezes falhou, diagnóstico da IA e a correção proposta.
// Sem correção automática, o diagnóstico diz o que o dev deve resolver antes de reexecutar.
import { FAILURES_BEFORE_DIAGNOSIS } from '../../shared/execution';
import type { PlanStep } from '../../shared/plan';
import type { useStepDiagnosis } from '../hooks/useStepDiagnosis';
import ConsentDialog from './ConsentDialog';
import { Alert } from './feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Diagnosis = ReturnType<typeof useStepDiagnosis>;

interface StepDiagnosisViewProps {
  failed: PlanStep;
  failures: number;
  diagnosis: Diagnosis;
}

function ProposedFix({ diagnosis }: { diagnosis: Diagnosis }) {
  const plan = diagnosis.plan;
  if (!plan) {
    return null;
  }
  return (
    <div className="plan">
      <Alert tone="info">Diagnóstico: {plan.diagnosis}</Alert>
      {plan.warnings.map((warning) => <Alert key={warning} tone="warn">{warning}</Alert>)}
      {plan.steps.length === 0 ? (
        <p className="muted">Sem correção automática. Resolva o que o diagnóstico descreve e clique em Reexecutar este passo.</p>
      ) : (
        <>
          <p className="muted">Correção proposta. Ao aplicar, o passo que falhou roda de novo no fim.</p>
          <ol className="plan__steps">
            {plan.steps.map((step) => (
              <li key={step.id} className={`plan__step${step.enabled ? '' : ' plan__step--off'}`}>
                <label className="plan__check">
                  <input type="checkbox" checked={step.enabled} onChange={() => diagnosis.toggleStep(step.id)} />
                  <span className="plan__title">{step.title}</span>
                </label>
                <Badge variant="outline" className={step.risk === 'baixo' ? undefined : 'border-warning/50 text-warning'}>risco {step.risk}</Badge>
                {step.requiresSudo && <Badge variant="outline" className="border-warning/50 text-warning">sudo</Badge>}
                <p className="plan__reason">{step.reason}</p>
              </li>
            ))}
          </ol>
          <Button type="button" onClick={diagnosis.apply} disabled={diagnosis.busy}>
            Aplicar correção e tentar de novo
          </Button>
        </>
      )}
    </div>
  );
}

function StepDiagnosisView({ failed, failures, diagnosis }: StepDiagnosisViewProps) {
  const isMine = diagnosis.stepId === failed.id;
  const canAsk = failures >= FAILURES_BEFORE_DIAGNOSIS;
  return (
    <div className="diagnosis">
      {isMine && diagnosis.error && <Alert>{diagnosis.error}</Alert>}
      {isMine && diagnosis.preview && (
        <ConsentDialog preview={diagnosis.preview} onConfirm={diagnosis.confirm} onCancel={diagnosis.cancel} />
      )}
      {isMine && <ProposedFix diagnosis={diagnosis} />}
      {!(isMine && diagnosis.plan) && (canAsk ? (
        <Button type="button" onClick={() => diagnosis.request(failed.id)} disabled={diagnosis.busy}>
          {diagnosis.busy ? 'Analisando…' : 'Diagnosticar com IA'}
        </Button>
      ) : (
        <p className="muted">Falhou {failures}x. Depois de {FAILURES_BEFORE_DIAGNOSIS} falhas você pode pedir o diagnóstico da IA.</p>
      ))}
    </div>
  );
}

export default StepDiagnosisView;
