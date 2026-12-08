# Design — Rodar no IntelliJ, validar e corrigir

Base: `requirements.md`, specs 03 (plano, provedor, validador), 04 (executor, `mcpClient`),
07 (`mcpUrl`, `projectPath`), `.kiro/steering/architecture.md` e `clean-code.md`.

## Visão

```
Passo 6: RunView         → useAppRun   → runService   → ipc/run.ts → services/run/
                                                                       ├─ runner.ts        executa via MCP e acompanha
                                                                       ├─ logTail.ts       lê o arquivo de saída que cresce
                                                                       ├─ readiness.ts     regras de "subiu" por tipo de servidor
                                                                       └─ httpProbe.ts     GET na URL descoberta
Passo 7: FixView/Report  → useFix      → fixService   → ipc/fix.ts → services/fix/
                                                                       ├─ logExcerpt.ts    trecho relevante do log
                                                                       ├─ fixPrompt.ts     prompt de correção
                                                                       └─ index.ts         provedor (spec 03) → validador → plano de correção
                                                       → executor da spec 04 (mesmo runner de passos)
```

Princípio para a defesa: **"subiu ou não" é decidido por regra, não pela IA**. A IA só
diagnostica e propõe correção, sempre com as ações do catálogo.

## Decisões

**DD-1 — Execução pelo MCP sem esperar o fim.** `mcpClient.callTool('execute_run_configuration',
{ configurationName, waitForExit: false, projectPath })`. A resposta traz um trecho da
saída e `fullOutputPath`, arquivo temporário que continua crescendo enquanto o processo
roda (documentação JetBrains, tool `execute_run_configuration`). Como IntelliJ e app estão
na mesma máquina, `logTail.ts` lê esse arquivo a cada 500 ms a partir do último byte lido.
Nome da run config: o criado pelo passo 5; sem ele, `get_run_configurations` e escolha
pelo dev (req. 1.3).

**DD-2 — Confirmação na IDE.** Sem o "brave mode", o IntelliJ pede confirmação para
executar run configurations. A tela mostra "Confirme a execução no IntelliJ" enquanto a
chamada não retorna. Não exigimos o brave mode (ele libera qualquer cliente MCP local).

**DD-3 — Regras de "subiu" (`readiness.ts`).** Tabela por tipo, escolhida pelo `goal` da
run config (spec 03, `MAVEN_RUN_GOALS`) ou pelo `kind`:

| Tipo | Subiu | Falhou | Porta e contexto |
|------|-------|--------|------------------|
| WildFly (`wildfly:dev`, `wildfly:run`, `wildfly-local`) | `WFLYSRV0025` (started) **e** nenhum `WFLYSRV0026` (started with errors) / `WFLYCTL0013` / `WFLYCTL0186` | `WFLYSRV0026`, `WFLYCTL0013`, `WFLYCTL0186`, `BUILD FAILURE` | `WFLYUND0006 ... listening on <host>:<porta>` e `WFLYUT0021: Registered web context: '<contexto>'` |
| Spring Boot (`spring-boot:run`) | `Started <App> in` | `APPLICATION FAILED TO START`, `BUILD FAILURE` | `Tomcat started on port <porta> ... context path '<contexto>'` |

Em todos: processo encerrado antes de "subiu" = falha; `RUN_TIMEOUT_MS = 10 * 60_000`.
`WFLYSRV0025` foi conferido no log real desta máquina (WildFly 39.0.1); os demais códigos
são os documentados do WildFly e Spring Boot `[A VALIDAR]` com uma execução real do sgn3 (T10).

**DD-4 — Checagem HTTP (`httpProbe.ts`).** URL = `http://localhost:<porta><contexto>`,
`GET` com `redirect: 'manual'` e timeout de 10 s, até 3 tentativas com 5 s de intervalo.
Status < 500 conta como no ar (aplicações com login respondem 302/401). Só `localhost`
é aceito, e o "Abrir no navegador" (`shell.openExternal`) valida isso também.

**DD-5 — Fallback sem MCP.** Só para run config `maven`: o mesmo `process.ts` da spec 04
roda `./mvnw <goal> -pl <module>` e as mesmas regras do DD-3 leem o stdout. A tela avisa
que a aplicação está rodando fora da IDE e oferece "Parar".

**DD-6 — Reexecução.** O MCP não tem tool para parar um run. Antes de rodar de novo, a
tela pede "Clique em Stop no IntelliJ" e o app espera a porta HTTP ficar livre
(`socket.connect` falhando), com timeout de 2 min. O app nunca mata processos da IDE.

**DD-7 — Trecho do log para a IA (`logExcerpt.ts`).** Até 300 linhas: blocos com
`ERROR`, `Caused by:`, `Exception`, `BUILD FAILURE` (com 10 linhas de contexto cada),
mais as últimas 80 linhas. Antes de enviar: máscara dos valores do `.env` informados no
passo 5 (mantidos só em memória na sessão) e dos padrões de segredo do DD-10 da spec 03
(`password=`, `//user:senha@`, etc.).

**DD-8 — Resposta de correção.** Mesmo provedor e mesma validação da spec 03. O schema é o
`AiPlan` com um campo a mais:

```ts
export interface AiFixPlan extends AiPlan {
  diagnosis: string;      // causa provável em português, citando a linha do log
}
```

O prompt (`fixPrompt.ts`) reaproveita o *system* do plano e acrescenta: "a aplicação não
subiu; use só ações do catálogo; se a causa for credencial, use `env.updateValues`; se não
houver ação segura, devolva um passo `manual` com a instrução".

**DD-9 — Nova ação no catálogo: `env.updateValues`.** `env.createFromExample` só acrescenta
chaves que faltam (spec 04, DD-6). Para credencial **errada**, a correção precisa pedir de
novo um valor que já existe. `env.updateValues` tem `keys` ⊆ chaves do `.env.example`,
abre o mesmo formulário com os campos vazios e substitui só essas chaves. Sem `sudo`,
risco baixo. Entra em `shared/catalog.ts` (spec 03, DD-2) e no executor (spec 04, DD-2).

**DD-10 — Teto de correção.** `MAX_FIX_ATTEMPTS = 1` em `shared/fix.ts`. Depois da
tentativa, se ainda falhar: relatório com o diagnóstico da IA, os passos aplicados e o
último erro do log, mais o passo manual sugerido.

**DD-11 — Consentimento do log.** O diálogo de consentimento da spec 03 (DD-9 de lá) ganha
o item "log da execução (até 300 linhas, credenciais mascaradas)" e um "Ver trecho
enviado" antes do primeiro envio de correção.

**DD-12 — Regras de avanço.** `WizardContext` ganha `run: RunOutcome | null` e
`report: FinalReport | null`.

```ts
execucao:  (ctx) => ctx.run !== null,          // subiu ou falhou: os dois avançam
validacao: (ctx) => ctx.report !== null,       // último passo: habilita "Concluído"
```

Ajuste necessário no `StepPanel`: hoje o botão do último passo fica sempre desabilitado
(`disabled={isLast || !canAdvance}`). Passa a habilitar "Concluído" quando
`canAdvance` for verdadeiro, e o clique só marca o fluxo como concluído.

## Contrato (`shared/run.ts`)

```ts
export type ServerKind = 'wildfly' | 'spring-boot';

export type RunEvent =
  | { type: 'waiting-ide-confirm' }
  | { type: 'output'; line: string }                        // já mascarada
  | { type: 'probing'; url: string; attempt: number }
  | { type: 'outcome'; outcome: RunOutcome };

export type RunOutcome =
  | { ok: true; url: string; startedInMs: number }
  | { ok: false; reason: 'deploy-error' | 'exited' | 'timeout' | 'http-failed' | 'mcp-unavailable'; lastLines: string[] };
```

## Telas

**Passo 6 (RunView):** botão "Rodar no IntelliJ" → "Confirme no IntelliJ" → painel de log
em tempo real → "Verificando http://localhost:8080/…" → resultado:
✓ "Aplicação no ar" + URL + "Abrir no navegador", ou ✗ motivo + últimas linhas.

**Passo 7:**
- Subiu: relatório final (req. 6).
- Falhou: "Pedir correção à IA" → consentimento do log (1ª vez) → diagnóstico + plano de
  correção (mesma `PlanReview` da spec 03) → "Aplicar correção" → execução (mesma
  `ExecutionView` da spec 04) → "Pare a aplicação no IntelliJ" → roda de novo → relatório.
- Depois da tentativa: relatório com o passo manual sugerido.

## Riscos

- **Primeira execução lenta.** `wildfly:dev` provisiona o servidor e baixa dependências;
  daí o timeout de 10 min e o log em tempo real.
- **Formato do `fullOutputPath`.** Pode ser apagado quando o processo termina; o `logTail`
  guarda as linhas lidas em memória.
- **Mensagens de log mudam entre versões.** As regras ficam numa tabela só (`readiness.ts`)
  para ajustar sem mexer no resto.

## Fora de escopo

Loop de correção com mais de 1 tentativa, depurar a aplicação, rodar testes, parar
processos da IDE, deploy em ambiente remoto.
