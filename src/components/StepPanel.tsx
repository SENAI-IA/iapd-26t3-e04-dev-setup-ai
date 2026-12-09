// StepPanel: painel da etapa ativa, frase do que falta e navegação.
import type { ReactNode } from 'react';
import type { Step } from '../steps';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from './feedback';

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
  const Icon = step.icon;
  return (
    <Card aria-live="polite" className="gap-6">
      <CardHeader>
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Icon className="size-4" aria-hidden="true" />
          Etapa {position.current + 1} de {position.total}
        </p>
        <CardTitle className="text-xl">{step.title}</CardTitle>
        <CardDescription>{step.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {children}
        {completed && position.isLast && <Alert tone="info">Setup concluído. Bom desenvolvimento!</Alert>}
      </CardContent>
      <CardFooter className="justify-end gap-3 border-t pt-6">
        {!canAdvance && blocker && <span className="mr-auto text-sm text-muted-foreground">{blocker}</span>}
        <Button type="button" variant="outline" onClick={onPrev} disabled={position.isFirst}>
          Voltar
        </Button>
        <Button type="button" onClick={onNext} disabled={!canAdvance || (position.isLast && completed)}>
          {position.isLast ? 'Concluído' : 'Avançar'}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default StepPanel;
