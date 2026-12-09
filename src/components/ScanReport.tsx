// Passo 3: resultado da varredura agrupado (sistema, Java, ferramentas, WildFly, serviços, portas).
import { TOOL_IDS, type ScanResult, type ToolId } from '../../shared/scan';
import SdkmanNotice from './SdkmanNotice';
import { Alert, CheckLine } from './feedback';
import { Button } from '@/components/ui/button';

interface ScanReportProps {
  result: ScanResult | null;
  running: boolean;
  error: string | null;
  onRun: () => void;
}

const TOOL_LABELS: Record<ToolId, string> = {
  maven: 'Maven', git: 'Git', docker: 'Docker', dockerCompose: 'Docker Compose', psql: 'Cliente PostgreSQL', sdkman: 'SDKMAN',
};

const yesNo = (value: boolean | null, yes: string, no: string) => (value === null ? 'não deu para saber' : value ? yes : no);

function ScanGroups({ result }: { result: ScanResult }) {
  const os = result.os;
  return (
    <ul className="checks">
      <CheckLine tone="ok" label="Sistema">
        {os.distro} {os.version}{os.idLike.length ? ` (base ${os.idLike.join(', ')})` : ''} · {os.arch} · apt {os.apt ? '✓' : '—'} · grupo sudo {os.sudoGroup ? '✓' : '—'}
      </CheckLine>
      <CheckLine tone={result.jdks.length ? 'ok' : 'unknown'} label="Java">
        {result.jdks.length === 0 ? 'Nenhum JDK encontrado' : result.jdks
          .map((j) => `${j.version} (${j.source === 'sdkman' ? 'SDKMAN' : 'sistema'})${j.active ? ' ativo' : ''}`).join(' · ')}
      </CheckLine>
      {TOOL_IDS.map((id) => (
        <CheckLine key={id} tone={result.tools[id].path ? 'ok' : 'unknown'} label={TOOL_LABELS[id]}>
          {result.tools[id].path ? result.tools[id].version ?? 'versão desconhecida' : 'não encontrado'}
        </CheckLine>
      ))}
      <CheckLine tone={result.wildflys.length ? 'ok' : 'unknown'} label="WildFly">
        {result.wildflys.length === 0 ? 'Nenhuma instalação encontrada' : result.wildflys.map((w) => `${w.version ?? '?'} (${w.name})`).join(' · ')}
      </CheckLine>
      <CheckLine tone={result.postgres.some((p) => p.online) ? 'ok' : 'unknown'} label="PostgreSQL">
        {result.postgres.length === 0 ? 'Nenhum servidor local listado' : result.postgres
          .map((p) => `${p.version} ${p.online ? 'online' : 'offline'} na porta ${p.port}`).join(' · ')}
      </CheckLine>
      <CheckLine tone={result.docker.running ? 'ok' : 'unknown'} label="Docker">
        {yesNo(result.docker.running, 'ativo', 'parado')} · acesso sem sudo: {yesNo(result.docker.userHasAccess, 'sim', 'não')}
      </CheckLine>
      <CheckLine tone="ok" label="Portas">
        {Object.entries(result.ports).map(([port, used]) => `${port} ${used ? 'em uso' : 'livre'}`).join(' · ')}
      </CheckLine>
    </ul>
  );
}

function ScanReport({ result, running, error, onRun }: ScanReportProps) {
  return (
    <div className="step-content">
      {result && !result.tools.sdkman.path && <SdkmanNotice />}
      {result && <ScanGroups result={result} />}
      {result?.errors.map((e) => <Alert key={e.item + e.message} tone="warn">{e.message}</Alert>)}
      {error && <Alert>{error}</Alert>}
      <div className="step-content__actions">
        <Button variant="outline" type="button" onClick={onRun} disabled={running}>
          {running ? 'Varrendo…' : result ? 'Varrer de novo' : error ? 'Tentar de novo' : 'Iniciar varredura'}
        </Button>
      </div>
    </div>
  );
}

export default ScanReport;
