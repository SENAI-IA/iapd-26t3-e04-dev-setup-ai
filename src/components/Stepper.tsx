// Stepper: trilha de etapas e barra de progresso.
import type { Step } from '../steps';

interface StepperProps {
  steps: Step[];
  current: number;
  unlocked: number;
  progress: number;
  onGoToStep: (index: number) => void;
}

// Stepper: trilha de etapas + barra de progresso.
// Estados: done / active / todo / locked (cor + ícone). Preserva ARIA.
function Stepper({ steps, current, unlocked, progress, onGoToStep }: StepperProps) {
  return (
    <nav className="stepper" aria-label="Etapas do setup">
      <ol className="stepper__list">
        {steps.map((s, index) => {
          const locked = index > unlocked;
          const state =
            index < current ? 'done' : index === current ? 'active' : 'todo';
          return (
            <li
              key={s.id}
              className={`stepper__item stepper__item--${state}${
                locked ? ' stepper__item--locked' : ''
              }`}
            >
              <button
                type="button"
                className="stepper__dot"
                onClick={() => onGoToStep(index)}
                disabled={locked}
                aria-current={index === current ? 'step' : undefined}
                title={locked ? `${s.title} (bloqueado)` : s.title}
              >
                {index < current ? '✓' : locked ? '🔒' : index + 1}
              </button>
              <span className="stepper__label">{s.title}</span>
            </li>
          );
        })}
      </ol>
      <div className="stepper__progress" role="progressbar" aria-valuenow={progress}>
        <div className="stepper__progress-bar" style={{ width: `${progress}%` }} />
      </div>
    </nav>
  );
}

export default Stepper;
