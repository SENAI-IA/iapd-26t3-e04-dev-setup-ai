# Design — Verificação do IntelliJ

Base: `requirements.md` desta spec, spec 02 (varredura) e `.kiro/steering/architecture.md`.
Fatia: `scripts/scan/collectors/intellij.py` + `ipc/ide.ts` + `services/ide.ts` +
`hooks/useIdeCheck.ts` + `components/IdeStatus.tsx`.

## Fluxos

```
Verificar (botão "Verificar IntelliJ" / "Verificar novamente")
  → useIdeCheck.check()
    → ideService.checkIde()
      → window.devSetup.checkIde()               [preload]
        → ipc/ide.ts (handler fino)
          → services/ide.ts: execFile('python3', [ide_check.py, <pasta do projeto>])
            → collectors/intellij.py
  ← IdeCheckResponse

Abrir (botão "Abrir projeto no IntelliJ")
  → useIdeCheck.openProject()
    → ideService.openProject()
      → window.devSetup.openProjectInIde()       [preload, sem argumentos]
        → ipc/ide.ts
          → services/ide.ts: spawn(<launcher do IntelliJ>, [<pasta do projeto>], detached)
  ← IdeOpenResponse
```

## Decisões

**DD-1 — Fonte única do IntelliJ.**
A detecção do IntelliJ fica só em `collectors/intellij.py`, chamada pelo ponto de entrada
`scripts/scan/ide_check.py`. A varredura do passo 3 não detecta o IntelliJ: o plano
recebe o resultado deste passo e o da varredura separados.

**DD-2 — Onde procurar a instalação.**

| Origem | Caminho |
|--------|---------|
| JetBrains Toolbox | `~/.local/share/JetBrains/Toolbox/apps/intellij-idea-*` |
| Snap | `/snap/intellij-idea-community/current`, `/snap/intellij-idea-ultimate/current` |
| Manual | `/opt/idea*`, `~/idea*` |
| PATH | `which idea` → resolver o diretório de instalação |

Versão e edição vêm do `product-info.json` da instalação (`version`, `productCode`:
`IC` = Community, `IU` = Ultimate). Conferido nesta máquina: Toolbox,
`"version": "2025.1.2"`, `"productCode": "IU"`. A instalação usada é a **Ultimate** mais
recente; instalações Community aparecem em `others` e não liberam o passo.

**DD-3 — Versão mínima em constante.** `MIN_MCP_VERSION = (2025, 2)`, comparada como tupla
de inteiros (`"2025.1.2"` → `(2025, 1)`).

**DD-4 — IDE em execução.** Procurar em `/proc/*/cmdline` o processo do IntelliJ
(`com.intellij.idea.Main` ou o binário `bin/idea` da instalação). Só leitura do `/proc`
do próprio usuário.

**DD-5 — MCP ativo.** O MCP Server escuta em `127.0.0.1`, mas a porta não está fixa na
documentação. Estratégia:
1. Listar as portas em escuta do processo da IDE (`ss -ltnp`, filtrando pelo PID do DD-4).
2. Em cada porta, fazer um `GET /sse` com timeout de 1 s e considerar ativo se a resposta
   for `200` com `Content-Type: text/event-stream`. Fechar a conexão logo em seguida.

Só abre e fecha uma conexão HTTP local, sem chamar tool do MCP.
`[A VALIDAR]` em 2025.2+ (esta máquina tem 2025.1.2, sem MCP embutido).

**DD-6 — Projeto aberto na IDE.** O IntelliJ registra os projetos em
`~/.config/JetBrains/<Produto><Versão>/options/recentProjects.xml`. Cada projeto é uma
`<entry key="...">` e os abertos têm `RecentProjectMetaInfo opened="true"`. A chave usa
`$USER_HOME$` no lugar do home, então o coletor expande a variável e compara com a
pasta do projeto via `os.path.realpath`. A pasta de config usada é a da instalação
escolhida no DD-2 (ex.: `IntelliJIdea2025.2`, ou `IdeaIC2025.2` para Community).
Conferido nesta máquina (2025.1): o arquivo existe e marca `opened="true"`.
`[A VALIDAR]` quanto tempo a IDE leva para gravar o arquivo depois de abrir um projeto.
Se o atraso for grande, trocar por uma chamada read-only ao MCP com `projectPath`
(ex.: `get_project_modules`) quando o cliente MCP da spec 05 existir.

**DD-7 — Abrir o projeto sem confiar no renderer.**
- `electron/services/project.ts` guarda a última pasta escolhida no diálogo
  (`getSelectedProjectPath()`). `openProjectInIde()` não recebe argumento do renderer e
  usa essa pasta (req. 3.4; clean-code.md: entrada do renderer não é confiável).
- O launcher é `<instalação>/bin/idea`, conferido nesta máquina no Toolbox
  (`~/.local/share/JetBrains/Toolbox/apps/intellij-idea-ultimate/bin/idea`). Para instalações
  antigas sem `bin/idea`, usar `bin/idea.sh`.
- Execução: `spawn(launcher, [pasta], { detached: true, stdio: 'ignore' }).unref()`, sem shell.
  Se a IDE já estiver rodando, o launcher entrega a pasta à instância aberta.
- O caminho do launcher vem do resultado da última verificação, guardado no main
  (não vem do renderer).

**DD-8 — Contrato em `shared/ide.ts`.**

```ts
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
  installed: IntellijInstall | null;   // a mais recente
  others: IntellijInstall[];
  supportsMcp: boolean;                // versão >= 2025.2
  running: boolean;
  projectOpen: boolean;
  mcp: McpStatus;
  mcpUrl: string | null;               // ex.: "http://127.0.0.1:PORTA/sse", usado pela spec 05
}

type ScriptError = 'python-missing' | 'timeout' | 'invalid-output' | 'failed';

export type IdeCheckResponse =
  | { ok: true; data: IdeCheckResult }
  | { ok: false; error: ScriptError | 'no-project'; message: string };

export type IdeOpenResponse =
  | { ok: true }
  | { ok: false; error: 'no-project' | 'not-installed' | 'launch-failed'; message: string };
```

Os erros de script reaproveitam a spec 02 (DD-5 de lá). Se ela for implementada antes,
extrair a execução de Python para `electron/services/python.ts` e usar nos dois lugares.

**DD-9 — Início por botão.** Nada roda ao entrar no passo, então não há `useEffect`.
Depois de "Abrir projeto no IntelliJ", o app **não** verifica sozinho: mostra "Aguarde o
IntelliJ carregar e clique em Verificar novamente" (req. 3.5).

**DD-10 — Regra de avanço (bloqueante).** `WizardContext` ganha `ide: IdeCheckResult | null`.

```ts
// src/stepRules.ts
const isIdeReady = (ctx: WizardContext) =>
  ctx.ide !== null &&
  ctx.ide.projectPath === ctx.project?.path &&   // req. 6.3: trocou de projeto, invalida
  ctx.ide.installed !== null &&
  ctx.ide.installed.edition === 'ultimate' &&
  ctx.ide.projectOpen &&
  ctx.ide.mcp === 'active';

ide: isIdeReady,
```

`mcp === 'active'` já implica versão ≥ 2025.2 e IDE aberta. A frase do que falta
(req. 6.2) sai de `describeIdeBlocker(ctx)`, na ordem: não verificado → projeto trocado →
não instalado → só Community → versão antiga → projeto não aberto → MCP desligado.

**DD-11 — O app não instala o IntelliJ.** Como o passo 2 bloqueia, plano e instalação
nunca rodam sem IntelliJ. Instalar/atualizar a IDE fica fora do catálogo de ações.

## Tela (IdeStatus)

Antes da primeira verificação, só aparece o botão "Verificar IntelliJ". Depois:

| Linha | ✓ | ✗ / — |
|-------|---|-------|
| IntelliJ instalado | "IntelliJ IDEA Ultimate 2025.2.1 (Toolbox)" | ✗ "Não encontrado. Instale o IntelliJ IDEA 2025.2 ou superior (ex.: JetBrains Toolbox)." |
| Versão com MCP | "2025.2 ou superior" | ✗ "Versão sem MCP embutido. Atualize para 2025.2 ou superior." |
| Projeto aberto | "\<nome do projeto\> aberto no IntelliJ" | ✗ "Projeto não está aberto." + botão **Abrir projeto no IntelliJ** |
| MCP ativo | "MCP Server ativo" | ✗ "Ative em Settings → AI → MCP Server → Enable MCP Server" · — "Não verificado (IDE fechada)" |

Abaixo, o botão "Verificar novamente" e, se bloqueado, a frase de `describeIdeBlocker`.
`IdeStatus` é apresentação pura: recebe o resultado e emite `onCheck` e `onOpenProject`.

## Fora de escopo

Instalar ou atualizar o IntelliJ (DD-11), conectar como cliente MCP e chamar tools
(spec 05), configurar JDK e run configuration (spec 05), outras IDEs.
