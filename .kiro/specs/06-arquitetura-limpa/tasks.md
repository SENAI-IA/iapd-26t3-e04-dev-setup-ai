# Tasks — Arquitetura limpa

Base: `requirements.md` + `design.md`. Cada tarefa deixa o app funcionando.
Verificação por tarefa: `npm run build` passa e o fluxo manual do R8.3 continua igual.

## Fase 1 — Contrato e main
- [x] **T1 — Criar `shared/ipc.ts` e `shared/types.ts`** e incluir `shared` no `tsconfig.json`. _R1_
- [x] **T2 — Extrair `electron/window.ts`** (`createWindow`) e deixar `main.ts` só com ciclo de vida. _R2.1–2.2_
- [x] **T3 — Criar `electron/services/project.ts`** (diálogo + detecção de `pom.xml`) e `electron/ipc/project.ts` (registro do handler). _R2.3_
- [x] **T4 — Atualizar `preload.ts`** para usar `IPC` e implementar `DevSetupApi`. _R1.2, R2.4_

## Fase 2 — Renderer
- [x] **T5 — Mover tipos:** `src/types/window.d.ts` com `Window.devSetup: DevSetupApi`; remover `src/types.ts`; ajustar imports para `shared/types`. _R1.2, R4.4_
- [x] **T6 — `src/services/projectService.ts`** com resultado tipado e tratamento de erro. _R5, R6_
- [x] **T7 — `StepId` em `steps.ts` e `src/stepRules.ts`** com `canAdvanceByStep`. _R3_
- [x] **T8 — `src/hooks/useProjectSelection.ts`** (project, selecting, error, select). _R4.2, R6_
- [x] **T9 — `src/hooks/useWizard.ts`** (current, unlocked, progress, navegação). _R4.1_
- [x] **T10 — Reduzir `App.tsx`** a composição (~60 linhas) e exibir `error` no `ProjectPicker`. _R4.3, R6.1_

## Fase 3 — Documentação e fechamento
- [x] **T11 — Cabeçalho de responsabilidade** em todos os arquivos `.ts/.tsx`. _R7.3_
- [x] **T12 — `docs/arquitetura.md`** com diagrama e fluxo ponta a ponta; atualizar "Estrutura do projeto" do README. _R7.1–7.2_
- [x] **T13 — Script `typecheck`** e verificação final: build, fluxo manual completo, sem imports não usados. _R8_
- [ ] **T14 — Ensaio de defesa:** cada integrante explica sua fatia usando `#defesa-oral`.
