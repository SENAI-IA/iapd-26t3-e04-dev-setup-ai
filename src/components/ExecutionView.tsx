// Execução do plano: status por passo, saída em tempo real e ações conforme o estado.
import type { StepStatus } from '../../shared/execution';
import type { ApprovedPlan } from '../../shared/plan';
import type { useExecution } from '../hooks/useExecution';
import EnvForm from './EnvForm';
import { Alert, LogPanel } from './ui';

type Execution = ReturnType<typeof useExecution>;

interface ExecutionViewProps {
  plan: ApprovedPlan;
  execution: Execution;
  onOpenLogs: () => void;
}

const STATUS_LABEL: Record<StepStatus, string> = {
  pending: '○ aguardando', checking: '… verificando', running: '▶ executando', ok: '✓ ok',
  'already-ok': '✓ já estava ok', failed: '✗ falhou', skipped: '↷ pulado', 'waiting-user': '⏸ aguardando você',
};

function ExecutionView({ plan, execution, onOpenLogs }: ExecutionViewProps) {
  const steps = plan.steps.filter((s) => s.enabled);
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
              {step.requiresSudo && <span className="tag tag--sudo">sudo</span>}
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
          <button type="button" className="btn btn--primary" onClick={() => execution.confirm(confirm.stepId)}>Feito</button>
        </div>
      )}
      {execution.envRequest && <EnvForm fields={execution.envRequest.fields} onSubmit={execution.submitEnv} />}
      <LogPanel lines={execution.output} label="Saída da instalação" />
      {execution.error && <Alert>{execution.error}</Alert>}
      {execution.summary && <Alert tone={execution.summary.allDone ? 'info' : 'warn'}>
        {execution.summary.allDone ? 'Todos os passos marcados terminaram.' : 'A execução parou antes do fim.'}
      </Alert>}
      <div className="step-content__actions">
        {!started && <button type="button" className="btn btn--primary" onClick={execution.start}>Iniciar instalação</button>}
        {execution.isRunning && <button type="button" className="btn btn--ghost" onClick={execution.cancel}>Cancelar</button>}
        {failed && !execution.isRunning && (
          <>
            <button type="button" className="btn btn--primary" onClick={() => execution.retry(failed.id)}>Reexecutar este passo</button>
            <button type="button" className="btn btn--ghost" onClick={() => execution.skip(failed.id)}>Pular este passo</button>
          </>
        )}
        <button type="button" className="btn btn--ghost" onClick={onOpenLogs}>Abrir pasta de logs</button>
      </div>
    </div>
  );
}

export default ExecutionView;
