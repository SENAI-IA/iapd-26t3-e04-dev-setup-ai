// Contrato do passo 2 (verificação do IntelliJ): o que o coletor devolve e o que a tela recebe.

// Erros comuns a qualquer script Python chamado pelo main.
export type ScriptErrorCode = 'python-missing' | 'timeout' | 'invalid-output' | 'failed';

export type McpStatus = 'active' | 'inactive' | 'ide-closed' | 'unsupported-version';

export interface IntellijInstall {
  version: string;
  edition: 'community' | 'ultimate';
  path: string;
  launcher: string;
  source: 'toolbox' | 'snap' | 'manual' | 'path';
}

export interface IdeCheckResult {
  projectPath: string;                 // pasta verificada; trocar de projeto invalida
  installed: IntellijInstall | null;   // Ultimate mais recente (ou Community, se só houver ela)
  others: IntellijInstall[];
  supportsMcp: boolean;                // versão >= 2025.2
  running: boolean;
  projectOpen: boolean;
  mcp: McpStatus;
  mcpUrl: string | null;
  configDir: string | null;            // ~/.config/JetBrains/<Produto><Versão>; null sem IntelliJ
}

export type IdeCheckResponse =
  | { ok: true; data: IdeCheckResult }
  | { ok: false; error: ScriptErrorCode | 'no-project'; message: string };

export type IdeOpenResponse =
  | { ok: true }
  | { ok: false; error: 'no-project' | 'not-installed' | 'launch-failed'; message: string };
