// StepPanel: painel da etapa ativa e navegação.
import type { ReactNode } from 'react';
import type { Step } from '../steps';

interface StepPanelProps {
  step: Step;
  current: number;
  total: number;
  canAdvance: boolean;
  isFirst: boolean;
  isLast: boolean;
  onPrev: () => void;
  onNext: () => void;
  children?: ReactNode; // slot para conteúdo específico do step (ex: ProjectPicker)
}

// Painel da etapa ativa: ícone, título, descrição, slot e ações de navegação.
function StepPanel({
  step,
  current,
  total,
  canAdvance,
  isFirst,
  isLast,
  onPrev,
  onNext,
  children,
}: StepPanelProps) {
  return (
    <section className="panel" aria-live="polite">
      <div className="panel__icon" aria-hidden="true">
        {step.icon}
      </div>
      <div className="panel__body">
        <span className="panel__eyebrow">
          Etapa {current + 1} de {total}
        </span>
        <h2 className="panel__title">{step.title}</h2>
        <p className="panel__description">{step.description}</p>
        {children}
      </div>

      <div className="panel__actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onPrev}
          disabled={isFirst}
        >
          Voltar
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onNext}
          disabled={isLast || !canAdvance}
        >
          {isLast ? 'Concluído' : 'Avançar'}
        </button>
      </div>
    </section>
  );
}

export default StepPanel;
