# Design — Verificar IntelliJ

Base: `requirements.md` desta spec, spec 03 (varredura) e `.kiro/steering/architecture.md`.

## Visão geral

Um coletor Python somente leitura descobre instalação, versão, edição, se a IDE está
rodando, se o projeto está aberto e se o MCP responde. O main roda o coletor com a pasta
guardada no passo 1 e memoriza o launcher. O renderer só exibe e oferece dois botões:
verificar e abrir o projeto.

Fatia: `scripts/scan/collectors/intellij.py` + `ipc/machine.ts` + `services/ide.ts` +
`hooks/useMachineChecks.ts` + `components/IdeStatus.tsx`.

## Arquitetura

```
Verificar ("Verificar IntelliJ" / "Verificar novamente")
  → useMachineChecks → setupServices.checkIde()
    → window.devSetup.checkIde()                 [preload]
      → ipc/machine.ts (handler fino)
        → services/ide.ts: python.ts → ide_check.py <pasta do projeto>
          → collectors/intellij.py
  ← IdeCheckResponse

Abrir ("Abrir projeto no IntelliJ")
  → useMachineChecks → setupServices.openProjectInIde()
    → window.devSetup.openProjectInIde()         [preload, sem argumentos]
      → ipc/machine.ts
        → services/ide.ts: spawn(<launcher>, [<pasta do projeto>], detached)
  ← IdeOpenResponse
```

## Componentes e interfaces

| Arquivo | Responsabilidade |
|---------|------------------|
| `scripts/scan/collectors/intellij.py` | Instalações, versão, edição, IDE rodando, projeto aberto, MCP |
| `scripts/scan/ide_check.py` | Ponto de entrada: imprime `IdeCheckResult` em JSON |
| `electron/services/python.ts` | Executa script Python sem shell, com timeout e erros tipados (compartilhado com a spec 03) |
| `electron/services/ide.ts` | `checkIde()` e `openProjectInIde()` |
| `electron/ipc/machine.ts` | Handlers `IPC.IDE_CHECK` e `IPC.IDE_OPEN_PROJECT` (e o da varredura, spec 03) |
| `electron/services/validation.ts` | `isIdeCheckResult`: confere o JSON do coletor antes de usar |
| `src/services/setupServices.ts` | Porta do renderer para os passos 2 a 7 |
| `src/hooks/useMachineChecks.ts` | Estado dos passos 2 e 3: resultado, carregamento e erro |
| `src/components/IdeStatus.tsx` | Apresentação: 4 linhas de status, botões e frase do bloqueio |
| `src/stepRules.ts` | `describeIdeBlocker` e a regra do passo `ide` |

## Modelos de dados

```ts
// shared/ide.ts
export type McpStatus = 'active' | 'inactive' | 'ide-closed' | 'unsupported-version';

export interface IntellijInstall {
  version: string;               // "2025.2.1"
  edition: 'community' | 'ultimate';
  path: string;
  launcher: string;              // <path>/bin/idea
  source: 'toolbox' | 'snap' | 'manual' | 'path';
}

export interface IdeCheckResult {
  projectPath: string;                 // pasta verificada (para invalidar ao trocar de projeto)
  installed: IntellijInstall | null;   // a Ultimate mais recente
  others: IntellijInstall[];
  supportsMcp: boolean;                // versão >= 2025.2
  running: boolean;
  projectOpen: boolean;
  mcp: McpStatus;
  mcpUrl: string | null;               // usado pelas specs 05 e 06
}

type ScriptError = 'python-missing' | 'timeout' | 'invalid-output' | 'failed';

export type IdeCheckResponse =
  | { ok: true; data: IdeCheckResult }
  | { ok: false; error: ScriptError | 'no-project'; message: string };

export type IdeOpenResponse =
  | { ok: true }
  | { ok: false; error: 'no-project' | 'not-installed' | 'launch-failed'; message: string };
```

## Decisões

**DD-1 — Fonte única do IntelliJ.** A detecção do IntelliJ fica só em
`collectors/intellij.py`. A varredura do passo 3 não detecta o IntelliJ; o plano recebe
os dois resultados separados.

**DD-2 — Onde procurar a instalação.**

| Origem | Caminho |
|--------|---------|
| JetBrains Toolbox | `~/.local/share/JetBrains/Toolbox/apps/intellij-idea-*` |
| Snap | `/snap/intellij-idea-community/current`, `/snap/intellij-idea-ultimate/current` |
| Manual | `/opt/idea*`, `~/idea*` |
| PATH | `which idea` → resolver o diretório de instalação |

Versão e edição vêm do `product-info.json` (`version`, `productCode`: `IC` Community,
`IU` Ultimate). Conferido na máquina de desenvolvimento: Toolbox, `2025.1.2`, `IU`.
Instalações Community aparecem em `others` e não liberam o passo.

**DD-3 — Versão mínima em constante.** `MIN_MCP_VERSION = (2025, 2)`, comparada como tupla
de inteiros (`"2025.1.2"` → `(2025, 1)`).

**DD-4 — IDE em execução.** Procurar em `/proc/*/cmdline` o processo do IntelliJ
(`com.intellij.idea.Main` ou o `bin/idea` da instalação). Só leitura do `/proc` do usuário.

**DD-5 — MCP ativo.** A porta do MCP não é fixa. Estratégia: listar as portas em escuta do
processo da IDE (`ss -ltnp`, filtrando pelo PID do DD-4) e, em cada uma, fazer `GET /sse`
com timeout de 1 s. Ativo = `200` com `Content-Type: text/event-stream`. Só abre e fecha
uma conexão local, sem chamar tool do MCP. `[A VALIDAR]` em 2025.2+.

**DD-6 — Projeto aberto na IDE.** Lido de
`~/.config/JetBrains/<Produto><Versão>/options/recentProjects.xml`: os abertos têm
`RecentProjectMetaInfo opened="true"`. A chave usa `$USER_HOME$`, então o coletor expande
a variável e compara com `os.path.realpath`. Validado no 2026.3: o arquivo só é regravado de
tempos em tempos e chega a marcar como aberto um projeto já fechado. Por isso, com o MCP
ativo, `checkIde()` confirma com a chamada read-only `get_project_modules({ projectPath })`:
a tool falha quando a pasta não pertence a nenhum projeto aberto. O arquivo vale só enquanto
o MCP está desligado, e nesse caso o passo já fica bloqueado.

**DD-7 — Abrir o projeto sem confiar no renderer.** `openProjectInIde()` não recebe
argumento: usa `getSelectedProjectPath()` (spec 01, DD-4) e o launcher memorizado na
última verificação. Execução: `spawn(launcher, [pasta], { detached: true, stdio: 'ignore' }).unref()`,
sem shell. Sem `bin/idea`, usar `bin/idea.sh`.

**DD-8 — Contrato em `shared/ide.ts`.** Ver "Modelos de dados". Os erros de script são os
mesmos da spec 03.

**DD-9 — Início por botão.** Nada roda ao entrar no passo, então não há `useEffect`.
Depois de abrir o projeto, o app não verifica sozinho (req. 3.5).

**DD-10 — Regra de avanço (bloqueante).**

```ts
const isIdeReady = (ctx: WizardContext) =>
  ctx.ide !== null &&
  ctx.ide.projectPath === ctx.project?.path &&   // req. 6.3: trocou de projeto, invalida
  ctx.ide.installed?.edition === 'ultimate' &&
  ctx.ide.projectOpen &&
  ctx.ide.mcp === 'active';
```

A frase do que falta sai de `describeIdeBlocker(ctx)`, na ordem: não verificado → projeto
trocado → não instalado → só Community → versão antiga → projeto não aberto → MCP desligado.

**DD-11 — O app não instala o IntelliJ.** Como o passo 2 bloqueia, plano e instalação nunca
rodam sem IntelliJ. Instalar ou atualizar a IDE fica fora do catálogo de ações.

### Tela (IdeStatus)

| Linha | ✓ | ✗ / — |
|-------|---|-------|
| IntelliJ instalado | "IntelliJ IDEA Ultimate 2025.2.1 (Toolbox)" | ✗ "Não encontrado. Instale o IntelliJ IDEA 2025.2 ou superior." |
| Versão com MCP | "2025.2 ou superior" | ✗ "Versão sem MCP embutido. Atualize para 2025.2 ou superior." |
| Projeto aberto | "\<projeto\> aberto no IntelliJ" | ✗ "Projeto não está aberto." + botão **Abrir projeto no IntelliJ** |
| MCP ativo | "MCP Server ativo" | ✗ "Ative em Settings → AI → MCP Server" · — "Não verificado (IDE fechada)" |

## Tratamento de erros

| Situação | Comportamento |
|----------|---------------|
| `python3` ausente, timeout, saída inválida | Mensagens de `python.ts` (iguais às da spec 03) |
| Nenhum projeto escolhido | `no-project`: "Selecione o projeto no passo 1." |
| Launcher falha ao abrir | `launch-failed` com a mensagem do sistema |

## Estratégia de testes

- 🧪 `scripts/scan/tests/test_intellij.py`: `product-info.json` e `recentProjects.xml`
  falsos (2025.1 sem MCP, 2025.2 com MCP, projeto aberto e fechado, `$USER_HOME$`).
- 🔎 `npm run typecheck` para o contrato e a regra de avanço.
- 👤 Tabela de cenários da task 6.1.

## Riscos

- A porta e o caminho `/sse` do MCP não estão documentados de forma estável (DD-5).
- O `recentProjects.xml` pode demorar a ser gravado pela IDE (DD-6).
