# Design — Instalar e configurar

Base: `requirements.md`, spec 04 (catálogo e plano), spec 02 (`mcpUrl`),
`.kiro/steering/architecture.md` e `clean-code.md`.

## Visão geral

O runner roda no main, num laço **verificar → executar → verificar** por passo. Cada ação
do catálogo tem um módulo com o mesmo contrato (`check` e `run`). O renderer só envia
comandos e recebe eventos. Quando o mesmo passo falha 3 vezes, a IA pode propor passos
de correção, que passam pelo mesmo validador do plano antes de o dev aprovar.

## Arquitetura

```
ExecutionView (Iniciar / Reexecutar / Pular / Feito / Cancelar)
  → useExecution                          [src/hooks]  estado por passo + saída
    → setupServices                       [src/services]
      → window.devSetup.exec.*            [preload]  invoke + onExecEvent
        → ipc/execution.ts                (handler fino)
          → services/execution/runner.ts  laço: verificar → executar → verificar
              ├─ actions/<grupo>.ts       um handler por ação do catálogo (DD-2)
              ├─ process.ts               spawn sem shell, streaming, cancelamento, máscara
              ├─ mcpClient.ts             cliente MCP do IntelliJ (DD-7)
              └─ services/logs.ts         log JSONL
  ← eventos 'exec:event' (status, linha de saída, pedido de ação do dev)

StepDiagnosisView ("Diagnosticar com IA", após 3 falhas)
  → useStepDiagnosis → ipc/execution.ts → fix/stepFix.ts → fix/fixRequest.ts
     → 🧠 provedor (spec 04) → ⚙️ validador (spec 04) → 👤 aprovar → runner.applyStepFix
```

## Componentes e interfaces

| Arquivo | Responsabilidade |
|---------|------------------|
| `shared/execution.ts` | `StepStatus`, `ExecEvent`, `EnvField`, limites do diagnóstico |
| `shared/stepList.ts` | Insere passos de correção antes do que falhou (função pura) |
| `electron/services/execution/runner.ts` | Laço, parada na falha, retry, skip, cancel, confirmação, diagnóstico |
| `electron/services/execution/actions/` | `sdkman.ts`, `system.ts` (apt, service, docker), `wildfly.ts`, `env.ts`, `maven.ts`, `ide.ts`, `index.ts` |
| `electron/services/execution/process.ts` | Processo filho, linhas em tempo real, últimas 200 linhas |
| `electron/services/execution/mcpClient.ts` | `callMcpTool(name, args)` |
| `electron/services/fix/stepFix.ts`, `fixRequest.ts` | Diagnóstico da IA para passo que falhou (DD-11) |
| `electron/services/secrets.ts`, `logs.ts` | Máscara e log |
| `src/components/ExecutionView.tsx`, `EnvForm.tsx`, `StepDiagnosisView.tsx` | Telas |
| `src/hooks/useExecution.ts`, `useStepDiagnosis.ts` | Estado do passo |

## Modelos de dados

```ts
// shared/execution.ts
export type StepStatus = 'pending' | 'checking' | 'running' | 'ok' | 'already-ok'
  | 'failed' | 'skipped' | 'waiting-user';

export type ExecEvent =
  | { type: 'status'; stepId: string; status: StepStatus; message?: string }
  | { type: 'output'; stepId: string; line: string }              // já mascarada
  | { type: 'need-env'; stepId: string; fields: EnvField[] }
  | { type: 'need-confirm'; stepId: string; instruction: string }
  | { type: 'sudo-notice'; stepId: string; command: string }
  | { type: 'steps-added'; planId: string; beforeStepId: string; steps: PlanStep[] }  // correção da IA
  | { type: 'finished'; planId: string; allDone: boolean };

export interface EnvField { key: string; secret: boolean; defaultValue: string | null }

export const FAILURES_BEFORE_DIAGNOSIS = 3;
export const MAX_DIAGNOSES_PER_STEP = 2;

// electron/services/execution/actions/types.ts
export interface ActionHandler {
  check(step: PlanStep, ctx: ExecContext): Promise<boolean>;   // antes e depois
  run(step: PlanStep, ctx: ExecContext): Promise<RunResult>;
}
```

## Decisões

**DD-1 — Execução no main, eventos para o renderer.** O renderer envia comandos (`start`,
`retry`, `skip`, `confirmManual`, `cancel`, `submitEnv`) e recebe eventos por
`webContents.send(IPC.EXEC_EVENT, ...)`. O preload expõe `onExecEvent(callback)`, que
devolve a função de cancelar a assinatura; o hook a chama no cleanup do `useEffect`
(único motivo do efeito: assinar evento externo).

**DD-2 — Uma ação = um handler com o mesmo contrato.** Mapa `Record<ActionType, ActionHandler>`
em `actions/index.ts`; o compilador obriga um handler por ação do catálogo.

| Ação | Execução | Verificação |
|------|----------|-------------|
| `sdkman.install` | `bash -c 'source ~/.sdkman/bin/sdkman-init.sh && sdk install "$1" "$2"' _ <c> <v>`, stdin `n\n` | pasta `~/.sdkman/candidates/<c>/<v>` existe |
| `sdkman.setDefault` | idem com `sdk default "$1" "$2"` | `current` → `<v>` |
| `apt.update` | `pkexec apt-get update` | sem verificação prévia; código de saída 0 |
| `apt.install` | `pkexec apt-get install -y <pacote>` | `dpkg-query` = `install ok installed` |
| `service.start` | `pkexec systemctl start <serviço>` | `systemctl is-active` |
| `service.stop` | `pkexec systemctl stop <serviço>` (não desabilita) | `systemctl is-active` não é `active` |
| `docker.addUserToGroup` | `pkexec usermod -aG docker <usuário>` | `getent group docker` contém o usuário; ok com aviso "faça logout/login" |
| `docker.composeUp` | `docker compose -f <arquivo> [-f <porta.yaml>] up -d [serviço]`, arquivo comum na raiz do projeto, timeout 10 min. Com `publish`, um compose extra em pasta temporária publica a porta do serviço em `127.0.0.1` sem alterar o do projeto | `docker compose ps --services --status running` contém os serviços; com `publish`, `docker compose port <serviço> <porta>` mostra `127.0.0.1:<host>` |
| `wildfly.download` | `fetch` do `.tar.gz` e do `.sha1` (DD-5), `tar -xzf` em `~/dev/server/` | manifesto com a versão |
| `env.createFromExample` | evento `need-env` → formulário → grava `.env` (DD-6) | `.env` tem as chaves e `.gitignore` contém `.env` |
| `env.updateValues` | `need-env` com campos vazios → substitui só essas chaves | valores gravados |
| `maven.installSettings` | copia `docker/settings.xml` para `~/.m2/settings.xml`; backup `settings.xml.bak-<data>`; rejeita link simbólico | conteúdo igual ao da origem |
| `maven.purgeArtifact` | apaga `~/.m2/repository/<groupId como pastas>/<artifactId>`; recusa caminho fora do repositório | pasta não existe |
| `maven.build` | `./mvnw -B [-U] -DskipTests [clean] package` ou `mvn ...`; `jdkPath` vira `JAVA_HOME` e entra no `PATH` só deste processo; timeout 15 min | código de saída 0 |
| `ide.setProjectJdk` | `need-confirm` com a instrução (spec 04, DD-13) | `.idea/misc.xml` aponta para um JDK do `jdk.table.xml` da IDE com a pasta pedida (espera até 10 s pela gravação após o "Feito") |
| `ide.createRunConfig` | MCP `create_new_file` em `.run/<nome>.run.xml` (DD-8). WildFly: antes, o servidor com a pasta pedida precisa estar em `javaeeAppServers.xml` (reaproveita um existente; senão pede e confere após o "Feito") | MCP `get_run_configurations` lista o nome |
| `manual` | `need-confirm` | dev clicou "Feito" |

Nos comandos com `bash -c`, versão e candidato entram como argumentos posicionais
(`"$1"`, `"$2"`), nunca concatenados no script.

**DD-3 — `sudo` via `pkexec`.** A senha é pedida pela janela do polkit; o app não tem campo
de senha e não usa `sudo -S`. Código de saída 126/127 = autenticação cancelada ou recusada.
Cada passo com `sudo` pede a senha de novo. `[A VALIDAR]` na task 1.3: a janela no
Linux Mint/Cinnamon.

**DD-4 — Processo, cancelamento e máscara.** `spawn(file, args, { shell: false })`, uma linha
por evento, últimas 200 linhas guardadas. "Cancelar" envia `SIGTERM` e, após 5 s,
`SIGKILL`. Cada linha passa por `maskSecrets` antes de ser emitida ou gravada.

**DD-5 — Download do WildFly.** URL fixa por versão:
`https://github.com/wildfly/wildfly/releases/download/<v>/wildfly-<v>.tar.gz` e `.sha1`.
SHA-1 calculado com `crypto` e comparado antes de extrair. Pasta de destino existente =
"já estava ok".

**DD-6 — Gravação do `.env`.** Lê o existente, acrescenta só as chaves que faltam, grava com
`mode: 0o600` e confere o `.gitignore`. O valor inicial de `DATABASE_URL` é
`ProjectLocalDefaults.databaseUrl` (spec 04, DD-15), enviado ao renderer só como
`defaultValue`.

**DD-7 — Cliente MCP do IntelliJ.** `@modelcontextprotocol/sdk`, restrito a `mcpClient.ts`.
O protocolo exige handshake, sessão e SSE; a biblioteca oficial evita reimplementar isso.
O resto do app chama só `callMcpTool(name, args)`. A spec 06 reaproveita o cliente.

**DD-8 — Conteúdo da run configuration.**
- `maven`: run config Maven com `goal` e `module` (equivale a `./mvnw <goal> -pl <module>`),
  rodando com o JDK do projeto (`jreName=#USE_PROJECT_JDK`) e sem testes. Caso do sgn3:
  `wildfly:dev` em `sgn-web`. `actions/mavenRun.ts` monta a linha (o passo 6 usa a mesma no
  terminal): `wildfly:dev` ganha `clean` antes, porque o goal monta o WAR explodido em
  `target/<nome>.war` e falha se um `package` anterior deixou ali o `.war` em arquivo. Sem o
  plugin no pom, o goal vira as coordenadas do plugin com `jboss-as.home=<wildflyPath>`
  (spec 04, DD-20). As variáveis de `env` vão em `environmentProperties`: chave sem valor é
  pedida ao dev, já preenchida com o `.env` ou com o compose do projeto (literal ou o padrão
  de `${VAR:-x}`). Como o `.run.xml` guarda os valores, `.run/DevSetup*` entra no `.gitignore`.
- `wildfly-local`: run config "JBoss/WildFly Local" da Ultimate, que referencia um
  application server registrado na IDE, que o MCP não cria. Sem o servidor registrado,
  o passo vira instrução manual antes de criar o XML.

**DD-9 — Log.** `userData/logs/exec-<timestamp>.jsonl`, uma linha por evento e por comando,
já mascarados. "Abrir pasta de logs" usa `shell.openPath`.

**DD-10 — Regra de avanço.** `instalacao` avança quando `execution.allDone` e
`execution.planId === plan.id`.

**DD-11 — Diagnóstico da IA para um passo que falhou.** Reexecutar não resolve erro de
ambiente (certificado, mirror, permissão). A partir da 3ª falha seguida do mesmo passo:
1. O main guarda a saída (últimas 200 linhas, mascaradas) e o motivo. `fix/stepFix.ts`
   envia isso à IA pelo mesmo pipeline da correção da spec 06: mesmo catálogo, mesmo
   validador, consentimento com os dados exatos.
2. A resposta traz `diagnosis` (até 3 frases) e passos do catálogo. Sem ação segura vem
   um passo `manual`. Se bastar tentar de novo, vem sem passos.
3. O dev revisa e aplica. O runner insere os passos antes do que falhou, emite
   `steps-added` e continua dali.
4. Limite de `MAX_DIAGNOSES_PER_STEP = 2`, separado do `MAX_FIX_ATTEMPTS` da spec 06.
   O plano aprovado no passo 4 não é alterado.

### Tela (passo 5)

- Lista dos passos com ícone de status, título e selo **sudo**.
- Painel de saída do passo atual (mono, rolagem automática, até 500 linhas).
- Ações conforme o estado: "Iniciar instalação" · "Cancelar" · em falha "Reexecutar" /
  "Pular" · em `waiting-user` "Feito" · após 3 falhas "Diagnosticar com IA".
- Formulário do `.env` em diálogo quando chega `need-env`.
- Antes de passo com sudo: "Este passo vai pedir sua senha do sistema: `<comando>`".
- Resumo ao fim e "Abrir pasta de logs".

## Tratamento de erros

| Situação | Comportamento |
|----------|---------------|
| Comando com código ≠ 0 ou verificação falhou | Passo `failed`, últimas linhas na tela, fluxo para |
| `pkexec` 126/127 | "Autenticação cancelada" |
| MCP não responde | Passo pausado, "reabra o IntelliJ" e "Tentar de novo" |
| Checksum do WildFly não confere | Passo falho, arquivo descartado |
| Diagnóstico sem ação segura | Passo `manual` com a instrução da IA |

## Estratégia de testes

- 🔎 `npm run typecheck`: o mapa de handlers obriga um handler por ação do catálogo.
- 👤 Cada grupo de ação conferido na máquina de desenvolvimento (tasks 2.x).
- 👤 Task 6.1 com o plano do sgn3.

## Riscos

- **`docker.addUserToGroup` só vale após novo login.** O passo fica ok com aviso; passos
  seguintes que usem Docker podem falhar na mesma sessão.
- **Builds longos.** `maven.build` pode levar minutos na primeira vez; timeout de 15 min e saída em tempo real.
- **`maven.installSettings` sobrescreve configuração pessoal.** Mitigado por backup e por mostrar os `<url>` no log.
