// Estado e navegação do wizard: passo atual, passos liberados, progresso e conclusão.
import { useState } from 'react';
import { STEPS, type StepId } from '../steps';

export function useWizard(canAdvanceFrom: (stepId: StepId) => boolean) {
  const [current, setCurrent] = useState(0);
  // Índice do passo mais avançado já liberado: um passo só é acessível
  // se todos os anteriores foram concluídos (via "Avançar").
  const [unlocked, setUnlocked] = useState(0);
  const [completed, setCompleted] = useState(false);

  const step = STEPS[current];
  const isFirst = current === 0;
  const isLast = current === STEPS.length - 1;
  const progress = Math.round(((current + 1) / STEPS.length) * 100);
  // No último passo, "poder avançar" significa poder clicar em Concluído.
  const canAdvance = canAdvanceFrom(step.id);

  const goPrev = () => setCurrent((i) => Math.max(0, i - 1));

  const goNext = () => {
    if (!canAdvance) {
      return;
    }
    if (isLast) {
      setCompleted(true);
      return;
    }
    setUnlocked((u) => Math.max(u, current + 1));
    setCurrent(current + 1);
  };

  const goToStep = (index: number) => {
    if (index <= unlocked) {
      setCurrent(index);
    }
  };

  return { step, current, unlocked, progress, isFirst, isLast, canAdvance, completed, goPrev, goNext, goToStep };
}
