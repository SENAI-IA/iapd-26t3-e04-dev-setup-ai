// Revisão do plano (passo 4 e correção do passo 7): passos com checkbox, sudo, risco, avisos.
import type { ApprovedPlan, GeneratedPlan } from '../../shared/plan';
import { Alert } from './feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface PlanReviewProps {
  plan: GeneratedPlan;
  approved: ApprovedPlan | null;
  dependencyWarnings: Record<string, string>;
  busy: boolean;
  onToggle: (stepId: string) => void;
  onApprove: () => void;
  onRegenerate?: () => void;
}

function PlanReview({ plan, approved, dependencyWarnings, busy, onToggle, onApprove, onRegenerate }: PlanReviewProps) {
  const isApproved = approved?.id === plan.id;
  return (
    <div className="plan">
      {plan.diagnosis && <Alert tone="info">Diagnóstico: {plan.diagnosis}</Alert>}
      {plan.steps.length === 0 && <Alert tone="info">Ambiente já atende o projeto. Nada a instalar.</Alert>}
      <ol className="plan__steps">
        {plan.steps.map((step) => (
          <li key={step.id} className={`plan__step${step.enabled ? '' : ' plan__step--off'}`}>
            <label className="plan__check">
              <input type="checkbox" checked={step.enabled} disabled={isApproved} onChange={() => onToggle(step.id)} />
              <span className="plan__title">{step.title}</span>
            </label>
            <Badge variant="outline" className={step.risk === 'baixo' ? undefined : 'border-warning/50 text-warning'}>risco {step.risk}</Badge>
            {step.requiresSudo && <Badge variant="outline" className="border-warning/50 text-warning" title="Pede a senha do sistema pela janela do próprio Linux">sudo</Badge>}
            <p className="plan__reason">{step.reason}</p>
            <p className="muted">Verificação: {step.verification}</p>
            {dependencyWarnings[step.id] && <Alert tone="warn">{dependencyWarnings[step.id]}</Alert>}
          </li>
        ))}
      </ol>
      {plan.alreadyOk.length > 0 && (
        <details className="plan__ok">
          <summary>Já está ok ({plan.alreadyOk.length})</summary>
          <ul>{plan.alreadyOk.map((item) => <li key={item.item}><strong>{item.item}</strong>: {item.reason}</li>)}</ul>
        </details>
      )}
      {plan.warnings.map((warning) => <Alert key={warning} tone="warn">{warning}</Alert>)}
      <div className="step-content__actions">
        {onRegenerate && <Button variant="outline" type="button" onClick={onRegenerate} disabled={busy}>Gerar de novo</Button>}
        <Button type="button" onClick={onApprove} disabled={isApproved || busy}>
          {isApproved ? 'Plano aprovado' : 'Aprovar plano'}
        </Button>
      </div>
    </div>
  );
}

export default PlanReview;
