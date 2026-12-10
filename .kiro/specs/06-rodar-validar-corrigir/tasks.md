# Tasks — Rodar no IntelliJ, validar e corrigir

Base: `requirements.md` + `design.md`. Pré-requisito: specs 02 a 05 (`mcpClient.ts`,
executor, provedor de IA, validador). Toda task deixa `npm run typecheck` passando.

- [x] 1. Rodar e decidir se subiu (passo 6)
  - [x] 1.1 Criar `shared/run.ts`, os canais `run:*` e `onRunEvent` no preload
    - _Requisitos: 2.3 · Verificação: 🔎_
  - [x] 1.2 Criar `logTail.ts`: leitura incremental do `fullOutputPath` e máscara de segredos
    - DD-1
    - _Requisitos: 2.3 · Verificação: 🔎_
  - [x] 1.3 Criar `readiness.ts` com a tabela do DD-3 e a extração de porta e contexto
    - _Requisitos: 3.1–3.3 · Verificação: 🔎_
  - [x] 1.4 Criar `httpProbe.ts` (DD-4) e a espera de porta livre (DD-6)
    - _Requisitos: 3.1, 5.1 · Verificação: 🔎_
  - [x] 1.5 Criar `services/run/index.ts`: `execute_run_configuration` sem esperar, aviso de confirmação, timeout de 10 min, fallback pelo terminal
    - DD-1, DD-2, DD-5
    - _Requisitos: 1.1–1.3, 2.1–2.4 · Verificação: 🔎_
  - [x] 1.6 Criar `useAppRun`, `RunView.tsx` e a regra `execucao`
    - _Requisitos: 2.3, 3.4, 7.1 · Verificação: 🔎_

- [x] 2. Corrigir (passo 7)
  - [x] 2.1 Acrescentar `env.updateValues` ao catálogo (spec 04) e ao executor (spec 05)
    - DD-9
    - _Requisitos: 4.9 · Verificação: 🔎_
  - [x] 2.2 Criar `services/fix/`: `logExcerpt.ts`, `fixRequest.ts`, `AiFixPlan` com `diagnosis`, validação da spec 04, `MAX_FIX_ATTEMPTS = 1` e consentimento do log
    - DD-7, DD-8, DD-10, DD-11
    - _Requisitos: 4.1–4.4, 4.7 · Verificação: 🔎_

- [x] 3. Relatório e avanço
  - [x] 3.1 Criar `useFix`, `FixView.tsx` e `FinalReport.tsx`, reaproveitando `PlanReview` e `ExecutionView`; regra `validacao` e botão "Concluído"
    - DD-12
    - _Requisitos: 4.5–4.8, 6.1, 6.2, 7.2 · Verificação: 🔎_

- [ ] 4. Fechamento
  - [ ] 4.1 Verificação manual com o sgn3 num IntelliJ 2025.2+
    - Subida normal com `wildfly:dev` em `sgn-web`, conferindo as mensagens do DD-3 e removendo o `[A VALIDAR]`
    - Senha de banco errada no `.env` → a correção deve propor `env.updateValues` → corrigir → subir
    - Falha sem correção segura → relatório com passo manual
    - Porta 8080 ocupada antes de rodar
    - Nenhuma senha no log enviado (conferir em "Ver trecho enviado")
    - _Requisitos: 1–7 · Verificação: 👤_
