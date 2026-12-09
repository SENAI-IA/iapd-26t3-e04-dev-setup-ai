# Design — Instalar e configurar

Base: `requirements.md`, spec 03 (catálogo e plano), spec 07 (`mcpUrl`),
`.kiro/steering/architecture.md` e `clean-code.md`.

## Visão

```
ExecutionView (botões Iniciar / Reexecutar / Pular / Feito / Cancelar)
  → useExecution                         [src/hooks]  estado por passo + saída
    → executionService                   [src/services]
      → window.devSetup.exec.*           [preload]  invoke + onEvent (assinatura de eventos)
        → ipc/execution.ts               (handler fino)
          → services/execution/runner.ts  laço: verificar → executar → verificar
              ├─ actions/<ação>.ts         uma entrada por ação do catálogo (DD-2)
              ├─ process.ts               spawn sem shell, streaming, cancelamento, máscara
              ├─ mcpClient.ts             cliente MCP do IntelliJ (DD-7)
              └─ executionLog.ts          log JSONL
  ← eventos 'exec:event' (status, linha de saída, pedido de ação do dev)
```

## Decisões

**DD-1 — Execução no main, eventos para o renderer.** O `runner` roda no processo main.
O renderer só envia comandos (`start`, `retry`, `skip`, `confirmManual`, `cancel`,
`submitEnv`) e recebe eventos por `webContents.send(IPC.EXEC_EVENT, ...)`. O preload
expõe `onExecEvent(callback)` que devolve a função de cancelar a assinatura; o hook a
chama no cleanup do `useEffect` (único motivo do efeito: assinar evento externo).

```ts
// shared/execution.ts
export type StepStatus = 'pending' | 'checking' | 'running' | 'ok' | 'already-ok'
  | 'failed' | 'skipped' | 'waiting-user';

export type ExecEvent =
  | { type: 'status'; stepId: string; status: StepStatus; message?: string }
  | { type: 'output'; stepId: string; line: string }               // já mascarada
  | { type: 'need-env'; stepId: string; fields: EnvField[] }
  | { type: 'need-confirm'; stepId: string; instruction: string }
  | { type: 'finished'; allOk: boolean };

export interface EnvField { key: string; secret: boolean; defaultValue: string | null }
```

**DD-2 — Uma ação = um módulo com o mesmo contrato.** Mapa `Record<ActionType, ActionHandler>`
em `actions/index.ts`; o compilador obriga a existir um handler por ação do catálogo.

```ts
export interface ActionHandler {
  check(step: PlanStep, ctx: ExecContext): Promise<boolean>;        // verificação (antes e depois)
  run(step: PlanStep, ctx: ExecContext): Promise<RunResult>;         // execução
}
```

| Ação | Execução | Verificação |
|------|----------|-------------|
| `sdkman.install` | `bash -c 'source ~/.sdkman/bin/sdkman-init.sh && sdk install "$1" "$2"' _ <candidate> <version>`, stdin `n\n` | pasta `~/.sdkman/candidates/<c>/<v>` existe |
| `sdkman.setDefault` | idem com `sdk default "$1" "$2"` | `~/.sdkman/candidates/<c>/current` → `<v>` |
| `apt.install` | `pkexec apt-get install -y <pacote>` | `dpkg-query -W -f='${Status}' <pacote>` = `install ok installed` |
| `service.start` | `pkexec systemctl start <serviço>` | `systemctl is-active <serviço>` |
| `docker.addUserToGroup` | `pkexec usermod -aG docker <usuário>` | `getent group docker` contém o usuário; status ok com aviso "faça logout/login" |
| `wildfly.download` | `fetch` do `.tar.gz` e do `.sha1` (DD-5), `tar -xzf` em `~/dev/server/` | manifesto do WildFly (mesma leitura da spec 02) com a versão |
| `env.createFromExample` | evento `need-env` → formulário → grava `.env` (DD-6) | `.env` tem as chaves e `.gitignore` contém `.env` |
| `env.updateValues` | evento `need-env` com os campos vazios → substitui só essas chaves no `.env` | valores gravados |
| `maven.installSettings` | copia `<projeto>/docker/settings.xml` para `~/.m2/settings.xml`; se o destino existe, grava antes `settings.xml.bak-<data>`; mostra no log os `<url>` do arquivo; rejeita link simbólico | conteúdo de `~/.m2/settings.xml` igual ao da origem (sem espaços) |
| `maven.build` | `./mvnw -B -DskipTests package` ou `mvn ...`, cwd = projeto, timeout 15 min | código de saída 0 |
| `ide.setProjectJdk` | evento `need-confirm` com a instrução (spec 03, DD-13) | dev clicou "Feito" |
| `ide.createRunConfig` | MCP `create_new_file` em `.run/<nome>.run.xml` (DD-7) | MCP `get_run_configurations` lista o nome |
| `manual` | evento `need-confirm` | dev clicou "Feito" |

Nos comandos com `bash -c`, versão e candidato entram como argumentos posicionais
(`"$1"`, `"$2"`), nunca concatenados no script. Os valores já passaram pela regra do
catálogo (`^[0-9][A-Za-z0-9.\-]*$`).

**DD-3 — `sudo` via `pkexec`.** A senha é pedida pela janela do polkit do sistema; o app
não tem campo de senha e não usa `sudo -S`. Código de saída 126/127 do `pkexec` =
autenticação cancelada/recusada. Cada passo com `sudo` pede a senha de novo (sem cache),
o que é aceitável para os 1–3 passos típicos. `[A VALIDAR]` na T3: janela do polkit
aparecendo no Linux Mint/Cinnamon (o `pkexec` existe nesta máquina e o `polkitd` está
ativo).

**DD-4 — Processo, cancelamento e máscara.** `process.ts` usa `spawn(file, args, { shell: false })`,
emite cada linha de stdout/stderr como evento e guarda as últimas 200 linhas para o
erro. "Cancelar" envia `SIGTERM` e, após 5 s, `SIGKILL`. Antes de emitir ou gravar, cada
linha passa por `maskSecrets(line, secrets)`, onde `secrets` são os valores do
formulário do `.env`.

**DD-5 — Download do WildFly.** URL fixa por versão (conferida para 39.0.1.Final, HTTP 200):
`https://github.com/wildfly/wildfly/releases/download/<v>/wildfly-<v>.tar.gz` e o mesmo
com `.sha1`. O arquivo vai para a pasta temporária, o SHA-1 é calculado com `crypto` e
comparado; só então é extraído em `~/dev/server/`. Pasta de destino já existente =
"já estava ok".

**DD-6 — Gravação do `.env`.** Lê o `.env` existente (se houver), acrescenta só as chaves
que faltam, grava com `fs.writeFile(..., { mode: 0o600 })` e confere o `.gitignore`
(linha `.env` ou padrão equivalente). Os valores nunca vão para o log nem para o
renderer depois de enviados. O valor inicial de `DATABASE_URL` é
`ProjectLocalDefaults.databaseUrl` (spec 03, DD-15), mandado ao renderer só no evento
`need-env` como `defaultValue`.

**DD-11 — Diagnóstico da IA para um passo que falhou.** Reexecutar não resolve erro de ambiente
(certificado, mirror, permissão). A partir da 3ª falha seguida do mesmo passo
(`FAILURES_BEFORE_DIAGNOSIS`), a tela oferece **Diagnosticar com IA**:

1. O main guarda a saída (últimas 200 linhas, já mascaradas) e o motivo de cada passo que falhou.
   `fix/stepFix.ts` envia isso à IA pelo mesmo pipeline da correção do passo 7 (`fix/fixRequest.ts`):
   mesmo catálogo, mesmo validador, consentimento com os dados exatos, a cada diagnóstico.
2. A resposta traz `diagnosis` (causa em até 3 frases) e passos do catálogo. Sem ação segura
   (certificado do servidor, VPN, rede), vem um passo `manual` com a instrução. Se bastar tentar
   de novo, vem sem passos e o diagnóstico explica.
3. O dev revisa e aplica. O runner insere os passos **antes** do que falhou, emite `steps-added`
   (antes de qualquer status deles, para a tela reconhecer os ids) e continua dali. Passo manual
   espera **Feito**; depois o passo que falhou reexecuta sozinho.
4. Limite de `MAX_DIAGNOSES_PER_STEP` (2) por passo, separado do `MAX_FIX_ATTEMPTS` do passo 7.
   Ids dos passos de correção: `sfix<n>-<i>`. O plano aprovado no passo 4 não é alterado.

**DD-7 — Cliente MCP do IntelliJ.** Primeiro uso do MCP no app; a spec 05 reaproveita.
`mcpClient.ts` conecta em `IdeCheckResult.mcpUrl` (spec 07) e expõe
`callTool(name, args)`. Opção recomendada: a biblioteca oficial
`@modelcontextprotocol/sdk` (cliente + transporte HTTP/SSE). Justificativa da
dependência nova (tech.md): o protocolo exige handshake `initialize`, sessão e leitura
de SSE; escrever isso à mão seria mais código para explicar e testar. **Decidido (07/12):**
usar a biblioteca oficial. É mantida pelos autores do protocolo, cobre os transportes que
o IntelliJ expõe (SSE e HTTP Stream) e fica restrita a `mcpClient.ts`: o resto do app
chama só `callTool(name, args)`, então trocar a biblioteca no futuro não afeta outros
arquivos. A spec 05 reaproveita o mesmo cliente.

**DD-8 — Conteúdo da run configuration.** `ide.createRunConfig` com `kind`:
- `maven`: XML de run config Maven com `goal` e `module` do plano (equivale a
  `./mvnw <goal> -pl <module>`; usa o wrapper quando existir). Só depende do projeto,
  não de configuração global da IDE. Caso do sgn3: `wildfly:dev` em `sgn-web`.
- `wildfly-local`: run config "JBoss/WildFly Local" da Ultimate. Ela referencia um
  *application server* registrado nas configurações globais da IDE, que o MCP não cria.
  `[A VALIDAR]` na T9: se o servidor não estiver registrado, o passo vira instrução
  manual ("Settings → Build → Application Servers → + → WildFly → `<wildflyPath>`") antes
  de criar o XML.

**DD-9 — Log.** `userData/logs/exec-<timestamp>.jsonl`, uma linha por evento de status e
por comando, já mascarados. Botão "Abrir pasta de logs" usa `shell.openPath` no main.

**DD-10 — Regra de avanço.** `WizardContext` ganha `execution: ExecutionSummary | null`
(`planId`, `allDone`). `canAdvanceByStep.instalacao = (ctx) => ctx.execution?.allDone === true
&& ctx.execution.planId === ctx.plan?.id`.

## Tela (passo 5)

- Lista dos passos do plano com ícone de status, título e selo **sudo**.
- Painel de saída do passo atual (fonte mono, rolagem automática, até 500 linhas na tela).
- Barra de ações conforme o estado: "Iniciar instalação" · "Cancelar" · em falha
  "Reexecutar este passo" / "Pular este passo" · em `waiting-user` "Feito".
- Formulário do `.env` em diálogo quando chegar o evento `need-env`.
- Antes de passo com sudo: faixa "Este passo vai pedir sua senha do sistema: `<comando>`".
- Resumo ao fim: quantos ok, já estavam ok, pulados; link "Abrir pasta de logs".

## Riscos

- **SDKMAN ausente.** Resolvido (07/12): o SDKMAN é pré-requisito, o passo 3 bloqueia sem
  ele e mostra os comandos para o dev instalar (spec 02, req. 9).
- **`docker.addUserToGroup` só vale após novo login.** O passo fica ok com aviso, e passos
  seguintes que usem Docker podem falhar na mesma sessão.
- **Builds longos.** `maven.build` pode levar vários minutos e baixar muitas dependências na
  primeira vez; timeout de 15 min e saída em tempo real.

## Pendências

1. ~~Biblioteca do cliente MCP~~ Resolvido (07/12): `@modelcontextprotocol/sdk` (DD-7).
2. ~~Ação `sdkman.setup`~~ Resolvido (07/12): SDKMAN é pré-requisito, sem ação de
   instalação no catálogo (spec 02, req. 9).
3. ~~Endereço padrão do banco~~ Resolvido (07/12): valor de `DATABASE_URL` do `.env.example` (DD-6).

## Fora de escopo

Correção automática por IA (spec 05), rodar a aplicação (spec 05), criar banco ou
carregar dump, desinstalar ou reverter passos.
