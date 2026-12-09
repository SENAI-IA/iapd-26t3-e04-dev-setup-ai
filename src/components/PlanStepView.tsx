// Passo 4: cartão do provedor, "Gerar plano", consentimento e revisão do plano.
import type { useAiSettings, usePlan } from '../hooks/usePlan';
import AiSettingsCard from './AiSettingsCard';
import ConsentDialog from './ConsentDialog';
import PlanReview from './PlanReview';
import { Alert } from './feedback';
import { Button } from '@/components/ui/button';

interface PlanStepViewProps {
  ai: ReturnType<typeof useAiSettings>;
  plan: ReturnType<typeof usePlan>;
}

function PlanStepView({ ai, plan }: PlanStepViewProps) {
  return (
    <div className="step-content">
      {ai.settings ? <AiSettingsCard settings={ai.settings} saving={ai.saving} error={ai.error} onSave={ai.save} /> : ai.error && <Alert>{ai.error}</Alert>}
      {!plan.plan && (
        <div className="step-content__actions">
          <Button type="button" onClick={plan.requestGenerate} disabled={plan.busy || !ai.settings?.hasKey}>
            {plan.busy ? 'Gerando plano…' : 'Gerar plano'}
          </Button>
        </div>
      )}
      {plan.error && <Alert>{plan.error}</Alert>}
      {plan.preview && <ConsentDialog preview={plan.preview} onConfirm={plan.confirmConsent} onCancel={plan.cancelConsent} />}
      {plan.plan && (
        <PlanReview
          plan={plan.plan}
          approved={plan.approved}
          dependencyWarnings={plan.warnings}
          busy={plan.busy}
          onToggle={plan.toggleStep}
          onApprove={plan.approve}
          onRegenerate={plan.requestGenerate}
        />
      )}
    </div>
  );
}

export default PlanStepView;
