# Design — Rodar no IntelliJ, validar e corrigir

Base: `requirements.md`, specs 02 (`mcpUrl`), 04 (plano, provedor, validador), 05
(executor, `mcpClient`), `.kiro/steering/architecture.md` e `clean-code.md`.

## Visão geral

Princípio para a defesa: **"subiu ou não" é decidido por regra, não pela IA**. O passo 6
lê o log por uma tabela fixa de mensagens e confirma com uma requisição HTTP. O passo 7
só chama a IA quando a regra disse "falhou", e a resposta passa pelo mesmo validador e
pelo mesmo executor do plano original.

## Arquitetura

```
Passo 6: RunView        → useAppRun → setupServices → ipc/execution.ts → services/run/
                                                                         ├─ index.ts      executa via MCP e acompanha
                                                                         ├─ logTail.ts    lê o arquivo de saída que cresce
                                                                         ├─ readiness.ts  regras de "subiu" por servidor
                                                                         └─ httpProbe.ts  GET na URL descoberta
Passo 7: FixView/FinalReport → useFix → setupServices → ipc/plan.ts → services/fix/
                                                                         ├─ logExcerpt.ts trecho relevante do log
                                                                         ├─ fixRequest.ts prompt + provedor + validador (spec 04)
                                                                         └─ index.ts      teto de tentativas
                                             → executor da spec 05 (mesmo runner de passos)
```

## Componentes e interfaces

| Arquivo | Responsabilidade |
|---------|------------------|
| `shared/run.ts` | `RunEvent`, `RunOutcome`, `MAX_FIX_ATTEMPTS` |
| `electron/services/run/index.ts` | `execute_run_configuration` sem esperar, timeout, fallback pelo terminal |
| `electron/services/run/logTail.ts` | Leitura incremental do `fullOutputPath` |
| `electron/services/run/readiness.ts` | Tabela de mensagens de "subiu" e "falhou" (DD-3) |
| `electron/services/run/httpProbe.ts` | Checagem HTTP e espera de porta livre (DD-4, DD-6) |
| `electron/services/fix/logExcerpt.ts` | Trecho do log para a IA (DD-7) |
| `electron/services/fix/fixRequest.ts` | Pipeline de correção, compartilhado com a spec 05 DD-11 |
| `electron/services/fix/index.ts` | Teto de correções (DD-10) |
| `src/components/RunView.tsx`, `FixView.tsx`, `FinalReport.tsx` | Telas |
| `src/hooks/useAppRun.ts`, `useFix.ts` | Estado dos passos |

## Modelos de dados

```ts
// shared/run.ts
export type ServerKind = 'wildfly' | 'spring-boot';

export type RunEvent =
  | { type: 'waiting-ide-confirm' }
  | { type: 'output'; line: string }                        // já mascarada
  | { type: 'probing'; url: string; attempt: number }
  | { type: 'outcome'; outcome: RunOutcome };

export type RunOutcome =
  | { ok: true; url: string; startedInMs: number }
  | { ok: false; reason: 'deploy-error' | 'exited' | 'timeout' | 'http-failed' | 'mcp-unavailable'; lastLines: string[] };

export const MAX_FIX_ATTEMPTS = 1;

// resposta da IA no passo 7
export interface AiFixPlan extends AiPlan {
  diagnosis: string;      // 🧠 causa provável em português, citando a linha do log
}
```

## Decisões

**DD-1 — Execução pelo MCP sem esperar o fim.** `callMcpTool('execute_run_configuration',
{ configurationName, waitForExit: false, projectPath })`. A resposta traz `fullOutputPath`,
arquivo que continua crescendo enquanto o processo roda. Como IDE e app estão na mesma
máquina, `logTail.ts` lê esse arquivo a cada 500 ms a partir do último byte lido.

**DD-2 — Confirmação na IDE.** Sem o "brave mode", o IntelliJ pede confirmação para executar
run configurations. A tela mostra "Confirme a execução no IntelliJ". Não exigimos o brave
mode, porque ele libera qualquer cliente MCP local.

**DD-3 — Regras de "subiu" (`readiness.ts`).** Tabela por tipo, escolhida pelo `goal` ou `kind`:

| Tipo | Subiu | Falhou | Porta e contexto |
|------|-------|--------|------------------|
| WildFly (`wildfly:dev`, `wildfly:run`, `wildfly-local`) | `WFLYSRV0025` e nenhum `WFLYSRV0026` / `WFLYCTL0013` / `WFLYCTL0186` | `WFLYSRV0026`, `WFLYCTL0013`, `WFLYCTL0186`, `BUILD FAILURE` | `WFLYUND0006 ... listening on <host>:<porta>` e `WFLYUT0021: Registered web context: '<contexto>'` |
| Spring Boot (`spring-boot:run`) | `Started <App> in` | `APPLICATION FAILED TO START`, `BUILD FAILURE` | `Tomcat started on port <porta> ... context path '<contexto>'` |

Em todos: processo encerrado antes de "subiu" = falha; `RUN_TIMEOUT_MS = 10 * 60_000`.
`BUILD SUCCESS` antes de "subiu" também é falha imediata: o goal só compila (antes, o passo
ficava 10 minutos esperando). Com servidor no ar, `BUILD SUCCESS` só aparece quando ele para.
WildFly: `WFLYSRV0021`/`WFLYCTL0080` (deploy desfeito) são falha. O contexto `/` conta como da
aplicação (o WildFly 42 só o registra ao implantar um WAR com `context-root /`); só
`/wildfly-services` é ignorado. Se o WildFly subiu e, passado `CONTEXT_GRACE_MS`, nenhum
contexto foi registrado, é falha de implantação: testar a URL daria a página de boas-vindas
do próprio servidor como "no ar" (`probeDecision` em `readiness.ts`).
`WFLYSRV0025` foi conferido num log real do WildFly 39.0.1; os demais códigos são os
documentados `[A VALIDAR]` com o sgn3 (task 4.1).

**DD-4 — Checagem HTTP.** URL = `http://localhost:<porta><contexto>`, `GET` com
`redirect: 'manual'`, timeout de 10 s, até 3 tentativas com 5 s de intervalo. Status < 500
conta como no ar (aplicações com login respondem 302/401). Só `localhost` é aceito,
inclusive no "Abrir no navegador".

**DD-5 — Fallback sem MCP.** Só para run config `maven`: `process.ts` (spec 05) roda
a mesma linha da run config (`mavenCommandLine` de `actions/mavenRun.ts`: goals, `-pl` e
`-D`), com as variáveis lidas do `environmentProperties` do `.run.xml`, e as regras do DD-3
leem o stdout. A tela avisa que a aplicação roda fora da IDE e oferece "Parar".

**DD-6 — Reexecução.** O MCP não tem tool para parar um run. A tela pede "Clique em Stop no
IntelliJ" e o app espera a porta HTTP ficar livre, com timeout de 2 min.

**DD-7 — Trecho do log para a IA.** Até 300 linhas: blocos com `ERROR`, `Caused by:`,
`Exception`, `BUILD FAILURE` (10 linhas de contexto cada), mais as últimas 80. Antes de
enviar, máscara dos valores do `.env` informados no passo 5 e dos padrões de segredo.

**DD-8 — Resposta de correção.** Mesmo provedor e mesma validação da spec 04, com o campo
`diagnosis`. O prompt acrescenta ao do plano: "a aplicação não subiu; use só ações do
catálogo; se a causa for credencial, use `env.updateValues`; se não houver ação segura,
devolva um passo `manual`".

**DD-9 — Ação `env.updateValues`.** `env.createFromExample` só acrescenta chaves que faltam.
Para credencial errada, a correção precisa pedir de novo um valor que já existe.
`env.updateValues` abre o formulário com os campos vazios e substitui só essas chaves.

**DD-10 — Teto de correção.** `MAX_FIX_ATTEMPTS = 1`. Se ainda falhar: relatório com o
diagnóstico, os passos aplicados, o último erro do log e o passo manual sugerido.

**DD-11 — Consentimento do log.** O diálogo da spec 04 ganha o item "log da execução (até
300 linhas, credenciais mascaradas)" e "Ver trecho enviado".

**DD-12 — Regras de avanço.** `execucao` avança com qualquer `RunOutcome` (subiu ou
falhou). `validacao` habilita "Concluído" quando há relatório.
**DD-13 — Projeto que sobe só pelo compose.** Sem `ide.createRunConfig` no plano de setup, mas
com `docker.composeUp` habilitado, `startRun` não usa o MCP: `run/compose.ts` lê
`docker compose ps --all --format json`, ignora portas de banco, e faz GET HTTP nas portas
publicadas dos containers `running` por até 3 min. Container com `exited` e código ≠ 0 falha
com as últimas 40 linhas do `compose logs`. O `RunOutcome` de sucesso leva `viaCompose: true`.
Sem run config e sem compose, continua a mensagem `no-run-config`.

### Telas

- **Passo 6 (RunView):** "Rodar no IntelliJ" → "Confirme no IntelliJ" → log em tempo real →
  "Verificando http://localhost:8080/…" → ✓ "Aplicação no ar" + URL, ou ✗ motivo + últimas linhas.
- **Passo 7:** se subiu, relatório final. Se falhou: "Pedir correção à IA" → consentimento →
  diagnóstico + correção (mesma `PlanReview`) → "Aplicar correção" (mesma `ExecutionView`)
  → "Pare a aplicação no IntelliJ" → roda de novo → relatório.

## Tratamento de erros

| `RunOutcome.reason` | Significado |
|---------------------|-------------|
| `deploy-error` | Mensagem de falha da tabela DD-3 |
| `exited` | Processo terminou antes de subir |
| `timeout` | Passou de 10 min |
| `http-failed` | Log disse que subiu, mas a URL respondeu ≥ 500 ou não respondeu |
| `mcp-unavailable` | MCP não respondeu; oferece fallback pelo terminal se for Maven |

## Estratégia de testes

- 🔎 `npm run typecheck` para contratos e regras de avanço.
- 👤 Task 4.1 com cenários de sucesso, credencial errada, falha sem correção segura e porta ocupada.

## Riscos

- **Primeira execução lenta.** `wildfly:dev` provisiona o servidor e baixa dependências; timeout de 10 min.
- **`fullOutputPath` pode ser apagado** quando o processo termina; `logTail` guarda as linhas lidas.
- **Mensagens de log mudam entre versões.** Ficam numa tabela só (`readiness.ts`).
