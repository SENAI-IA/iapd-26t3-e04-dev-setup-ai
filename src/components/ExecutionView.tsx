// Execução do plano: status por passo, saída em tempo real e ações conforme o estado.
import type { StepStatus } from '../../shared/execution';
import type { useExecution } from '../hooks/useExecution';
import EnvForm from './EnvForm';
import StepDiagnosisView from './StepDiagnosisView';
import { Alert, LogPanel } from './feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type Execution = ReturnType<typeof useExecution>;

interface ExecutionViewProps {
  execution: Execution;
  onOpenLogs: () => void;
}

const STATUS_LABEL: Record<StepStatus, string> = {
  pending: '○ aguardando', checking: '… verificando', running: '▶ executando', ok: '✓ ok',
  'already-ok': '✓ já estava ok', failed: '✗ falhou', skipped: '↷ pulado', 'waiting-user': '⏸ aguardando você',
};

function ExecutionView({ execution, onOpenLogs }: ExecutionViewProps) {
  const steps = execution.stepList;
  const failed = steps.find((s) => execution.steps[s.id]?.status === 'failed');
  const started = Object.keys(execution.steps).length > 0;
  const confirm = execution.confirmRequest;

  return (
    <div className="step-content">
      <ol className="exec">
        {steps.map((step) => {
          const state = execution.steps[step.id];
          return (
            <li key={step.id} className={`exec__step exec__step--${state?.status ?? 'pending'}`}>
              <span className="exec__status">{STATUS_LABEL[state?.status ?? 'pending']}</span>
              <span>{step.title}</span>
              {step.requiresSudo && <Badge variant="outline" className="border-warning/50 text-warning">sudo</Badge>}
              {state?.message && <span className="muted exec__message">{state.message}</span>}
            </li>
          );
        })}
      </ol>
      {execution.sudoNotice && execution.isRunning && (
        <Alert tone="info">Este passo vai pedir sua senha do sistema: <code>{execution.sudoNotice}</code></Alert>
      )}
      {confirm && (
        <div className="notice">
          <p className="notice__text">{confirm.instruction}</p>
          <Button type="button" onClick={() => execution.confirm(confirm.stepId)}>Feito</Button>
        </div>
      )}
      {execution.envRequest && <EnvForm fields={execution.envRequest.fields} onSubmit={execution.submitEnv} />}
      <LogPanel lines={execution.output} label="Saída da instalação" />
      {execution.error && <Alert>{execution.error}</Alert>}
      {failed && !execution.isRunning && (
        <StepDiagnosisView failed={failed} failures={execution.failures[failed.id] ?? 0} diagnosis={execution.diagnosis} />
      )}
      {execution.summary && <Alert tone={execution.summary.allDone ? 'info' : 'warn'}>
        {execution.summary.allDone ? 'Todos os passos marcados terminaram.' : 'A execução parou antes do fim.'}
      </Alert>}
      <div className="step-content__actions">
        {!started && <Button type="button" onClick={execution.start}>Iniciar instalação</Button>}
        {execution.isRunning && <Button variant="outline" type="button" onClick={execution.cancel}>Cancelar</Button>}
        {failed && !execution.isRunning && (
          <>
            <Button type="button" onClick={() => execution.retry(failed.id)}>Reexecutar este passo</Button>
            <Button variant="outline" type="button" onClick={() => execution.skip(failed.id)}>Pular este passo</Button>
          </>
        )}
        <Button variant="outline" type="button" onClick={onOpenLogs}>Abrir pasta de logs</Button>
      </div>
    </div>
  );
}

export default ExecutionView;
