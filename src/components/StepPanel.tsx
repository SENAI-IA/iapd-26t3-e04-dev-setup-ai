// StepPanel: painel da etapa ativa, frase do que falta e navegação.
import type { ReactNode } from 'react';
import type { Step } from '../steps';

interface StepPosition {
  current: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
}

interface StepPanelProps {
  step: Step;
  position: StepPosition;
  canAdvance: boolean;
  blocker: string | null;          // o que falta para liberar o botão
  completed: boolean;
  onPrev: () => void;
  onNext: () => void;
  children?: ReactNode;            // conteúdo específico do passo
}

function StepPanel({ step, position, canAdvance, blocker, completed, onPrev, onNext, children }: StepPanelProps) {
  return (
    <section className="panel" aria-live="polite">
      <div className="panel__icon" aria-hidden="true">
        {step.icon}
      </div>
      <div className="panel__body">
        <span className="panel__eyebrow">
          Etapa {position.current + 1} de {position.total}
        </span>
        <h2 className="panel__title">{step.title}</h2>
        <p className="panel__description">{step.description}</p>
        {children}
        {completed && position.isLast && (
          <p className="alert alert--info" role="status">Setup concluído. Bom desenvolvimento!</p>
        )}
      </div>

      <div className="panel__actions">
        {!canAdvance && blocker && <span className="panel__blocker">{blocker}</span>}
        <button type="button" className="btn btn--ghost" onClick={onPrev} disabled={position.isFirst}>
          Voltar
        </button>
        <button type="button" className="btn btn--primary" onClick={onNext} disabled={!canAdvance || (position.isLast && completed)}>
          {position.isLast ? 'Concluído' : 'Avançar'}
        </button>
      </div>
    </section>
  );
}

export default StepPanel;
