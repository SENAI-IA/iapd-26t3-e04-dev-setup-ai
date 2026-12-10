# Tasks — Selecionar projeto e navegar no wizard

Base: `requirements.md` + `design.md`. Toda task deixa `npm run typecheck` passando.
Commits de origem: `001752c` e `8636512`; reorganização em camadas pela spec `arquitetura-limpa`.

- [x] 1. Seleção de projeto no main
  - [x] 1.1 Criar `electron/services/project.ts` com `pickProject`, `inspectProject` e `getSelectedProjectPath`
    - Diálogo `openDirectory`; `isMaven` = existe `pom.xml` na raiz; guardar a pasta escolhida
    - _Requisitos: 1.1, 1.2, 1.3, 4.3 · Verificação: 🔎_
  - [x] 1.2 Registrar `IPC.PROJECT_SELECT` em `electron/ipc/project.ts` e expor `selectProject` no preload
    - _Requisitos: 4.1, 4.2 · Verificação: 🔎_

- [x] 2. Seleção de projeto no renderer
  - [x] 2.1 Criar `src/services/projectService.ts` com `SelectProjectResult`
    - _Requisitos: 1.5 · Verificação: 🔎_
  - [x] 2.2 Criar `useProjectSelection` e `ProjectPicker` com nome, caminho e aviso de `pom.xml`
    - _Requisitos: 1.2, 1.3, 1.4, 1.5 · Verificação: 🔎_

- [x] 3. Wizard
  - [x] 3.1 Definir `StepId` e `STEPS` em `src/steps.ts`
    - _Requisitos: 2.1 · Verificação: 🔎_
  - [x] 3.2 Criar `useWizard` com passo atual, passos liberados, progresso e conclusão
    - _Requisitos: 2.2, 2.3, 3.3 · Verificação: 🔎_
  - [x] 3.3 Criar `blockerByStep` e `canAdvanceByStep` em `src/stepRules.ts` (DD-1)
    - Regra do passo `projeto`: projeto escolhido e com `pom.xml`
    - _Requisitos: 1.4, 3.1, 3.2 · Verificação: 🔎_
  - [x] 3.4 Criar `Stepper` e `StepPanel` com a frase do que falta e o botão "Concluído"
    - _Requisitos: 2.2, 3.2, 3.3 · Verificação: 🔎_

- [ ] 4. Fechamento
  - [ ] 4.1 Verificação manual: escolher pasta Maven, cancelar o diálogo, escolher pasta sem `pom.xml` (Avançar bloqueado), voltar e avançar, tentar clicar num passo bloqueado
    - _Requisitos: 1, 2, 3 · Verificação: 👤_
