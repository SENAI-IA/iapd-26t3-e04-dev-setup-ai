// Passo 2: as 4 linhas da verificação do IntelliJ e o botão de abrir o projeto. Apresentação pura.
import type { IdeCheckResult } from '../../shared/ide';
import { Alert, CheckLine, type CheckTone } from './feedback';
import { Button } from '@/components/ui/button';

interface IdeStatusProps {
  result: IdeCheckResult | null;
  checking: boolean;
  error: string | null;
  openedHint: boolean;
  onCheck: () => void;
  onOpenProject: () => void;
}

const EDITION = { ultimate: 'Ultimate', community: 'Community' };
const SOURCE = { toolbox: 'Toolbox', snap: 'Snap', manual: 'instalação manual', path: 'PATH' };

function installLine(result: IdeCheckResult) {
  const install = result.installed;
  if (!install) {
    return <CheckLine tone="fail" label="IntelliJ instalado">Não encontrado. Instale o IntelliJ IDEA Ultimate 2025.2 ou superior (ex.: JetBrains Toolbox).</CheckLine>;
  }
  if (install.edition !== 'ultimate') {
    return <CheckLine tone="fail" label="IntelliJ instalado">Edição Community não suportada: o app usa a run configuration de WildFly, que só existe na Ultimate.</CheckLine>;
  }
  return <CheckLine tone="ok" label="IntelliJ instalado">IntelliJ IDEA {EDITION[install.edition]} {install.version} ({SOURCE[install.source]})</CheckLine>;
}

function mcpLine(result: IdeCheckResult) {
  const tones: Record<IdeCheckResult['mcp'], [CheckTone, string]> = {
    active: ['ok', 'MCP Server ativo'],
    inactive: ['fail', 'Ative em Settings → AI → MCP Server → Enable MCP Server'],
    'ide-closed': ['unknown', 'Não verificado (IDE fechada)'],
    'unsupported-version': ['unknown', 'Não verificado (versão sem MCP)'],
  };
  const [tone, text] = tones[result.mcp];
  return <CheckLine tone={tone} label="MCP ativo">{text}</CheckLine>;
}

function IdeStatus({ result, checking, error, openedHint, onCheck, onOpenProject }: IdeStatusProps) {
  const canOpen = result?.installed && !result.projectOpen;
  return (
    <div className="step-content">
      {result && (
        <ul className="checks">
          {installLine(result)}
          <CheckLine tone={result.supportsMcp ? 'ok' : result.installed ? 'fail' : 'unknown'} label="Versão com MCP">
            {result.supportsMcp ? '2025.2 ou superior' : 'Versão sem MCP embutido. Atualize para 2025.2 ou superior.'}
          </CheckLine>
          <CheckLine tone={result.projectOpen ? 'ok' : 'fail'} label="Projeto aberto">
            {result.projectOpen ? 'Projeto aberto no IntelliJ' : 'Projeto não está aberto no IntelliJ.'}
          </CheckLine>
          {mcpLine(result)}
        </ul>
      )}
      {result && result.others.length > 0 && (
        <p className="muted">Outras instalações: {result.others.map((o) => `${EDITION[o.edition]} ${o.version}`).join(', ')}</p>
      )}
      {openedHint && <Alert tone="info">Aguarde o IntelliJ carregar o projeto e clique em Verificar novamente.</Alert>}
      {error && <Alert>{error}</Alert>}
      <div className="step-content__actions">
        <Button variant="outline" type="button" onClick={onCheck} disabled={checking}>
          {checking ? 'Verificando…' : result ? 'Verificar novamente' : 'Verificar IntelliJ'}
        </Button>
        {canOpen && (
          <Button variant="outline" type="button" onClick={onOpenProject}>Abrir projeto no IntelliJ</Button>
        )}
      </div>
    </div>
  );
}

export default IdeStatus;
