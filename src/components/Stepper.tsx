// Stepper: trilha de etapas e barra de progresso.
import { Check, Lock } from 'lucide-react';
import type { Step } from '../steps';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface StepperProps {
  steps: Step[];
  current: number;
  unlocked: number;
  progress: number;
  onGoToStep: (index: number) => void;
}

// Estados de cada etapa: concluída (check), atual (preenchida), futura (número) e bloqueada (cadeado).
function Stepper({ steps, current, unlocked, progress, onGoToStep }: StepperProps) {
  return (
    <nav aria-label="Etapas do setup" className="flex flex-col gap-4">
      <ol className="m-0 flex list-none justify-between gap-2 p-0">
        {steps.map((s, index) => {
          const locked = index > unlocked;
          const isDone = index < current;
          const isActive = index === current;
          return (
            <li key={s.id} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => onGoToStep(index)}
                disabled={locked}
                aria-current={isActive ? 'step' : undefined}
                title={locked ? `${s.title} (bloqueado)` : s.title}
                className={cn(
                  'grid size-8 place-items-center rounded-full border text-xs font-medium transition-colors',
                  'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  isActive && 'border-primary bg-primary text-primary-foreground',
                  isDone && 'border-success/40 bg-success/10 text-success hover:bg-success/20',
                  !isActive && !isDone && 'bg-card text-muted-foreground hover:bg-accent',
                  locked && 'cursor-not-allowed opacity-50 hover:bg-card',
                )}
              >
                {isDone ? <Check className="size-4" /> : locked ? <Lock className="size-3.5" /> : index + 1}
              </button>
              <span
                className={cn(
                  'hidden max-w-28 text-center text-xs leading-tight text-muted-foreground md:block',
                  isActive && 'font-medium text-foreground',
                  locked && 'opacity-50',
                )}
              >
                {s.title}
              </span>
            </li>
          );
        })}
      </ol>
      <Progress value={progress} aria-label="Progresso do setup" className="h-1" />
    </nav>
  );
}

export default Stepper;
