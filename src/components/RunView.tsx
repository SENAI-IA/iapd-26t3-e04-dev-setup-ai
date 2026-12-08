// Passo 6: rodar no IntelliJ, acompanhar o log e mostrar "no ar" ou o motivo da falha.
import type { useAppRun } from '../hooks/useAppRun';
import { Alert, LogPanel } from './ui';

interface RunViewProps {
  run: ReturnType<typeof useAppRun>;
  label?: string;
}

function phaseText(run: RunViewProps['run']): string | null {
  const phase = run.phase;
  switch (phase.kind) {
    case 'waiting-ide-confirm':
      return 'Confirme a execução no IntelliJ, se a IDE pedir.';
    case 'waiting-port-free':
      return `Clique em Stop no IntelliJ: a porta ${phase.port} ainda está ocupada.`;
    case 'running':
      return 'Subindo a aplicação… (a primeira execução pode baixar muitas dependências)';
    case 'probing':
      return `Verificando ${phase.url} (tentativa ${phase.attempt} de 3)…`;
    default:
      return null;
  }
}

function RunView({ run, label = 'Rodar no IntelliJ' }: RunViewProps) {
  const busy = !['idle', 'done'].includes(run.phase.kind);
  const outcome = run.outcome;
  const status = phaseText(run);
  return (
    <div className="step-content">
      {status && <Alert tone="info">{status}</Alert>}
      {run.runs > 0 && !busy && <Alert tone="info">Antes de rodar de novo, clique em Stop no IntelliJ.</Alert>}
      <LogPanel lines={run.output} label="Log da aplicação" />
      {outcome?.ok && (
        <div className="notice notice--ok">
          <p className="notice__title">✓ Aplicação no ar{outcome.viaTerminal ? ' (pelo terminal, fora da IDE)' : ''}</p>
          <code>{outcome.url}</code>
          <button type="button" className="btn btn--primary btn--small" onClick={() => run.openUrl(outcome.url)}>Abrir no navegador</button>
        </div>
      )}
      {outcome && !outcome.ok && (
        <>
          <Alert>✗ {outcome.message}</Alert>
          {outcome.lastLines.length > 0 && run.output.length === 0 && <LogPanel lines={outcome.lastLines} label="Últimas linhas" />}
        </>
      )}
      {run.error && <Alert>{run.error}</Alert>}
      <div className="step-content__actions">
        <button type="button" className="btn btn--primary" onClick={run.start} disabled={busy}>
          {run.runs > 0 ? 'Rodar de novo' : label}
        </button>
        {outcome && !outcome.ok && outcome.canUseTerminal && (
          <button type="button" className="btn btn--ghost" onClick={run.startTerminal} disabled={busy}>Rodar pelo terminal</button>
        )}
        {outcome?.ok && outcome.viaTerminal && (
          <button type="button" className="btn btn--ghost" onClick={run.stopTerminal}>Parar</button>
        )}
      </div>
    </div>
  );
}

export default RunView;
