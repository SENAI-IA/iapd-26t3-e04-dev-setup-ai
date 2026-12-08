# Tasks — Planejamento com IA

Base: `requirements.md` + `design.md`. Pré-requisito: specs 07 e 02 implementadas
(`python.ts`, `IdeCheckResult`, `ScanResult`). Verificação por tarefa: `npm run build` e
`npm run test:scan` passam.

## Fase 1 — Fatos do projeto

- [x] **T1 — `scripts/scan/project_reader.py`** + `shared/project.ts` (DD-1): pom com
  resolução de `${...}`, plugins do pom raiz e dos módulos, `.sdkmanrc`, wrapper, compose,
  `standalone*.xml`, chaves do `.env.example` e o valor de `DATABASE_URL` sem credenciais
  (DD-15), README truncado. _Req 1_
- [x] **T2 — Testes** com um pom no formato do sgn3 (pom raiz com módulos e
  `${java.version}`), `.env.example` com valores (conferir que não saem) e arquivos
  ausentes. _Req 1.2, 1.4, 1.5_

## Fase 2 — Catálogo e validação (sem IA)

- [x] **T3 — `shared/catalog.ts`** com a tabela do DD-2 e `shared/plan.ts` (DD-4). _Req 4.2, 4.8_
- [x] **T4 — `electron/services/plan/planValidation.ts`** (DD-6) e **`planBuilder.ts`**
  (DD-3), testados com planos falsos: ação inexistente, pacote fora da lista, chave fora
  do `.env.example`, JDK inexistente, goal sem o plugin no módulo e versão do SDKMAN
  inexistente. Incluir a checagem de dependências ao desmarcar (DD-16). _Req 4.6, 4.8, 5.2_
- [x] **T4a — `services/plan/sdkmanVersions.ts`** (DD-18): `sdk list java` com timeout,
  extração dos identificadores, filtro pela versão principal e aviso quando offline.

> Sem testes automatizados em TypeScript por enquanto (decisão de 07/12). Conferir os
> casos acima manualmente, com planos falsos, durante a T4 e de novo na T13.

## Fase 3 — Provedores e chave

- [x] **T5 — Camada de provedores** em `electron/services/ai/` (`types.ts`,
  `openAiCompatible.ts`, `index.ts`) + `shared/aiProviders.ts`, com Gemini como padrão
  (DD-5). Conferido com `fetch` simulado: URL, modelo, `json_schema`, e os 8 códigos de
  erro. Falta testar com chave real do AI Studio na T13. _Req 2.1, 2.5_
- [x] **T6 — `services/aiSettings.ts`** com `safeStorage` e fallback de sessão (DD-8);
  `ipc/aiSettings.ts`; expor no preload sem nunca devolver a chave. _Req 2.2–2.4_

## Fase 4 — Orquestração

- [x] **T7 — `planPrompt.ts`** (DD-7) e mascaramento do README (DD-10). _Req 3.2, 4.1, 4.5_
- [x] **T8 — `services/plan/index.ts`**: fatos → prompt → provedor → validação com até 2
  correções → builder → log (DD-12); `ipc/plan.ts`; preload. _Req 4, 6.3_

## Fase 5 — Renderer

- [x] **T9 — `useAiSettings` + `AiSettingsCard.tsx`**. _Req 2.2_
- [x] **T10 — Diálogo de consentimento** com "Ver dados enviados" (DD-9). _Req 3.3, 3.4_
- [x] **T11 — `usePlan` + `PlanReview.tsx`**: passos com checkbox, selo sudo, risco,
  "Já está ok", avisos, "Gerar de novo", "Aprovar plano", plano vazio. _Req 5_
- [x] **T12 — Regra `plano` em `stepRules.ts`** com invalidação por `basedOn` (DD-11) e
  conteúdo no mapa de passos. _Req 6.1, 6.2_

## Fase 6 — Fechamento

- [ ] **T13 — Verificação manual com o sgn3** nos dois provedores: conferir o exemplo
  esperado do design, medir tokens de entrada, simular chave inválida e sem rede,
  desmarcar um passo, voltar ao passo 3 e confirmar que o plano é invalidado. Marcar ✅
  no `requirements.md`.

## Rastreabilidade

| Req | Tarefas |
|-----|---------|
| 1 | T1, T2 |
| 2 | T5, T6, T9 |
| 3 | T7, T10 |
| 4 | T3, T4, T7, T8 |
| 5 | T11 |
| 6 | T8, T12 |
