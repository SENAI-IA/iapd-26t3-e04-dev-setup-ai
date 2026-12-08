# Tasks — Rodar no IntelliJ, validar e corrigir

Base: `requirements.md` + `design.md`. Pré-requisito: specs 07, 02, 03 e 04 implementadas
(`mcpClient.ts`, executor, provedor de IA, validador). Sem testes automatizados por
enquanto (decisão de 07/12). Verificação por tarefa: `npm run build` passa.

## Fase 1 — Rodar e decidir se subiu (passo 6)

- [x] **T1 — `shared/run.ts`** (contrato), canais `run:*` em `shared/ipc.ts`, `onRunEvent` no preload.
- [x] **T2 — `services/run/logTail.ts`**: leitura incremental do `fullOutputPath`, máscara de segredos. _Req 2.3 · DD-1_
- [x] **T3 — `services/run/readiness.ts`** com a tabela do DD-3 e extração de porta/contexto. _Req 3.1–3.3_
- [x] **T4 — `services/run/httpProbe.ts`** (DD-4) e espera de porta livre (DD-6). _Req 3.1b, 5_
- [x] **T5 — `services/run/runner.ts`**: `execute_run_configuration` sem esperar o fim,
  aviso de confirmação na IDE, timeout de 10 min, fallback pelo terminal para `maven`. _Req 1, 2 · DD-1, DD-2, DD-5_
- [x] **T6 — `useAppRun` + `RunView.tsx`** e regra `execucao`. _Req 2.3, 3.4, 7.1_

## Fase 2 — Corrigir (passo 7)

- [x] **T7 — Ação `env.updateValues`** em `shared/catalog.ts` (spec 03) e no executor (spec 04). _Req 4.9 · DD-9_
- [x] **T8 — `services/fix/`**: `logExcerpt.ts`, `fixPrompt.ts`, `AiFixPlan` com `diagnosis`,
  validação da spec 03, `MAX_FIX_ATTEMPTS = 1`; consentimento do log. _Req 4 · DD-7, DD-8, DD-10, DD-11_
- [x] **T9 — `useFix` + `FixView.tsx` + `FinalReport.tsx`**, reaproveitando `PlanReview` e
  `ExecutionView`; regra `validacao` e botão "Concluído" no `StepPanel`. _Req 4.5–4.8, 6, 7.2 · DD-12_

## Fase 3 — Fechamento

- [ ] **T10 — Verificação manual com o sgn3** (precisa de IntelliJ 2025.2+):
  - subida normal com `wildfly:dev` em `sgn-web`, conferindo as mensagens do DD-3 e
    removendo o `[A VALIDAR]`;
  - falha provocada por senha de banco errada no `.env` → a correção deve propor
    `env.updateValues` → corrigir → subir;
  - falha sem correção segura → relatório com passo manual;
  - porta 8080 ocupada antes de rodar;
  - nenhuma senha no log enviado (conferir em "Ver trecho enviado").
  Marcar ✅ no `requirements.md`.

## Rastreabilidade

| Req | Tarefas |
|-----|---------|
| 1 | T5 |
| 2 | T2, T5, T6 |
| 3 | T3, T4, T6 |
| 4 | T7, T8, T9 |
| 5 | T4 |
| 6 | T9 |
| 7 | T6, T9 |
