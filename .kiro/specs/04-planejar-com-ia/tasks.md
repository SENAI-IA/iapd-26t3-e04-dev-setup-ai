# Tasks — Planejar com IA

Base: `requirements.md` + `design.md`. Pré-requisito: specs 02 e 03 (`python.ts`,
`IdeCheckResult`, `ScanResult`). Toda task deixa `npm run typecheck` e `npm run test:scan` passando.

- [x] 1. Fatos do projeto
  - [x] 1.1 Criar `project_reader.py` e `shared/project.ts`
    - pom com `${...}`, plugins do pom raiz e dos módulos, `.sdkmanrc`, wrapper, compose, `standalone*.xml`, chaves do `.env.example`, `DATABASE_URL` sem credenciais, README truncado
    - _Requisitos: 1.1–1.5 · Verificação: 🧪_
  - [x] 1.2 Escrever os testes com pom no formato do sgn3 e `.env.example` com valores
    - _Requisitos: 1.2, 1.4, 1.5 · Verificação: 🧪_

- [x] 2. Catálogo e validação (sem IA)
  - [x] 2.1 Criar `shared/catalog.ts` (tabela do DD-2) e `shared/plan.ts` (DD-4)
    - _Requisitos: 4.2, 4.8 · Verificação: 🔎_
  - [x] 2.2 Criar `planValidation.ts` (DD-6), `planBuilder.ts` (DD-3) e `planDependencies.ts` (DD-16)
    - Conferir com planos falsos: ação inexistente, pacote fora da lista, chave fora do `.env.example`, JDK inexistente, goal sem plugin
    - _Requisitos: 4.6, 4.8, 5.2 · Verificação: 🔎 👤_
  - [x] 2.3 Criar `sdkmanVersions.ts` (DD-18): `sdk list java`, filtro pela versão principal, aviso sem internet
    - _Requisitos: 4.6 · Verificação: 👤_

- [x] 3. Provedores e chave
  - [x] 3.1 Criar `electron/services/ai/` e `shared/aiProviders.ts`, com Gemini como padrão (DD-5)
    - Conferido com `fetch` simulado: URL, modelo, `json_schema` e os 8 códigos de erro
    - _Requisitos: 2.1, 2.6 · Verificação: 🔎 👤_
  - [x] 3.2 Criar `aiSettings.ts` com `safeStorage` e fallback de sessão (DD-8); handlers em `ipc/plan.ts`; nunca devolver a chave ao renderer
    - _Requisitos: 2.3–2.5 · Verificação: 🔎_
  - [x] 3.3 Criar o adaptador do Claude em `electron/services/ai/claude.ts` e incluir `claude` em `shared/aiProviders.ts` (DD-19)
    - Messages API com `output_config.format` (saída estruturada) e `effort: medium`; mensagens de erro compartilhadas em `ai/errors.ts`
    - _Requisitos: 2.1, 2.2, 2.6 · Verificação: 🔎_
  - [ ] 3.4 Gerar um plano com chave real do Claude e medir o tempo de resposta contra o limite de 60 s
    - _Requisitos: 2.6, 4.1 · Verificação: 👤_

- [x] 4. Orquestração
  - [x] 4.1 Criar `planPrompt.ts` (DD-7) e o mascaramento do README (DD-10)
    - _Requisitos: 3.2, 4.1, 4.5 · Verificação: 🔎_
  - [x] 4.2 Criar `aiPlanner.ts` e `services/plan/index.ts`: fatos → prompt → provedor → validação com até 2 correções → builder → log (DD-12)
    - _Requisitos: 4.1–4.7, 6.3 · Verificação: 🔎_

- [x] 5. Renderer
  - [x] 5.1 Criar `AiSettingsCard.tsx`
    - _Requisitos: 2.2–2.5 · Verificação: 🔎_
  - [x] 5.2 Criar `ConsentDialog.tsx` com "Ver dados enviados" (DD-9)
    - _Requisitos: 3.3, 3.4 · Verificação: 🔎_
  - [x] 5.3 Criar `usePlan` e `PlanReview.tsx`: checkbox, selo sudo, risco, "Já está ok", avisos, "Gerar de novo", "Aprovar plano", plano vazio
    - _Requisitos: 5.1–5.5 · Verificação: 🔎_

- [x] 6. Regra de avanço
  - [x] 6.1 Criar a regra `plano` com invalidação por `basedOn` (DD-11)
    - _Requisitos: 6.1, 6.2 · Verificação: 🔎_

- [ ] 7. Fechamento
  - [ ] 7.1 Verificação manual com o sgn3 e chave real do Gemini
    - Repetir com Gemini e com Claude
    - Conferir o exemplo esperado do design, medir tokens de entrada, simular chave inválida e sem rede, desmarcar um passo, voltar ao passo 3 e confirmar que o plano é invalidado
    - _Requisitos: 1–6 · Verificação: 👤_
