# Tasks — Instalar e configurar

Base: `requirements.md` + `design.md`. Pré-requisito: specs 07, 02 e 03 implementadas
(catálogo, `PlanStep`, plano aprovado, `mcpUrl`). Sem testes automatizados por enquanto
(decisão de 07/12): cada task é conferida manualmente. Verificação por tarefa:
`npm run build` passa.

## Fase 1 — Base de execução

- [x] **T1 — `shared/execution.ts`** (DD-1), canais `exec:*` em `shared/ipc.ts`, API
  `exec` no `DevSetupApi` com `onExecEvent` que devolve a função de cancelar. _Req 1.4_
- [x] **T2 — `services/execution/process.ts`**: `spawn` sem shell, linhas em tempo real,
  últimas 200 linhas, cancelamento (`SIGTERM` → `SIGKILL`), `maskSecrets`. _Req 1.3, 1.5, 5.7 · DD-4_
- [ ] **T3 — Teste do `pkexec` nesta máquina**: confirmar a janela do polkit no Cinnamon e
  os códigos de saída de cancelamento. Ajustar DD-3 e remover o `[A VALIDAR]`. _Req 4.1, 4.3_
- [x] **T4 — `runner.ts`**: laço verificar → executar → verificar, parada na falha,
  `retry`, `skip`, `confirmManual`, `cancel`; `executionLog.ts` (DD-9). _Req 1, 2, 3, 7_

## Fase 2 — Ações (uma task por grupo, conferir cada uma na mão)

- [x] **T5 — `sdkman.install`, `sdkman.setDefault`**. Conferir com `java 21.0.10-tem` (caso do sgn3). _Req 4.4_
- [x] **T6 — `apt.install`, `service.start`, `docker.addUserToGroup`** com `pkexec`. _Req 4_
- [x] **T7 — `wildfly.download`** com SHA-1 e extração em `~/dev/server/`. _Req 8 · DD-5_
- [x] **T8 — `env.createFromExample`** + formulário (DD-6), `.gitignore`, permissão `600`. _Req 5_
- [x] **T9 — `mcpClient.ts`** (após decidir DD-7) e **`ide.createRunConfig`** nos dois `kind`;
  validar a questão do application server (DD-8). _Req 6.2, 6.3_
- [x] **T10 — `maven.build`, `manual`, `ide.setProjectJdk`**. _Req 6.1_
- [x] **T10b — `maven.installSettings`**: o README do sgn3 manda copiar `docker/settings.xml` para `~/.m2`
  (mirror do Nexus). Backup do arquivo atual antes de sobrescrever. [A VALIDAR]: executar numa máquina sem `~/.m2/settings.xml`.

## Fase 3 — Renderer

- [x] **T11 — `src/services/executionService.ts` e `src/hooks/useExecution.ts`**
  (assinatura de eventos no `useEffect`, com comentário do motivo). _DD-1_
- [x] **T12 — `ExecutionView.tsx`, `EnvForm.tsx`** e a faixa de aviso de sudo, sobre os
  tokens de `theme.css`. _Req 1.4, 3.2, 4.2, 5.1–5.3_
- [x] **T13 — Regra `instalacao` em `stepRules.ts`** (DD-10) e conteúdo no mapa de passos. _Req 9_

- [x] **T13b — Diagnóstico da IA para passo que falhou** (DD-11): `fix/fixRequest.ts`, `fix/stepFix.ts`,
  `applyStepFix` no runner, evento `steps-added`, `useStepDiagnosis` e `StepDiagnosisView`.
  [A VALIDAR]: com chave real, no erro de certificado do Nexus.

## Fase 4 — Fechamento

- [ ] **T14 — Verificação manual com o plano do sgn3** nesta máquina: JDK 21.0.10-tem via
  SDKMAN, `.env` com `DATABASE_*`, run config WildFly 39.0.1, um passo `manual`; repetir a
  instalação e conferir que tudo vira "já estava ok"; cancelar um passo; recusar a senha
  do `pkexec`; conferir que nenhuma senha aparece no log. Marcar ✅ no `requirements.md`.

## Rastreabilidade

| Req | Tarefas |
|-----|---------|
| 1 | T1, T2, T4, T12 |
| 2 | T4, T5–T10 |
| 3 | T4, T12 |
| 4 | T3, T6, T12 |
| 5 | T2, T8, T12 |
| 6 | T9, T10 |
| 7 | T4 |
| 8 | T5–T8 |
| 9 | T13 |
