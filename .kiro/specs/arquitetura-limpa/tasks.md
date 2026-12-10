# Tasks — Arquitetura limpa

Base: `requirements.md` + `design.md`. Cada task deixa o app funcionando: `npm run build`
passa e o roteiro manual do req. 8.3 continua igual.

- [x] 1. Contrato e main
  - [x] 1.1 Criar `shared/ipc.ts` e `shared/types.ts` e incluir `shared` no `tsconfig.json`
    - _Requisitos: 1.1–1.3 · Verificação: 🔎_
  - [x] 1.2 Extrair `electron/window.ts` e deixar `main.ts` só com o ciclo de vida
    - _Requisitos: 2.1, 2.2 · Verificação: 🔎_
  - [x] 1.3 Criar `electron/services/project.ts` e `electron/ipc/project.ts`
    - _Requisitos: 2.3 · Verificação: 🔎_
  - [x] 1.4 Atualizar o `preload.ts` para usar `IPC` e implementar `DevSetupApi`
    - _Requisitos: 1.2, 2.4 · Verificação: 🔎_

- [x] 2. Renderer
  - [x] 2.1 Criar `src/types/window.d.ts`, remover `src/types.ts` e importar de `shared/types`
    - _Requisitos: 1.2, 4.4 · Verificação: 🔎_
  - [x] 2.2 Criar `src/services/projectService.ts` com resultado tipado
    - _Requisitos: 5.1, 5.2, 6.1 · Verificação: 🔎_
  - [x] 2.3 Criar `StepId` em `steps.ts` e `canAdvanceByStep` em `src/stepRules.ts`
    - _Requisitos: 3.1–3.3 · Verificação: 🔎_
  - [x] 2.4 Criar `useProjectSelection` e `useWizard`
    - _Requisitos: 4.1, 4.2, 6.1 · Verificação: 🔎_
  - [x] 2.5 Reduzir `App.tsx` a composição e exibir o erro no `ProjectPicker`
    - _Requisitos: 4.3, 6.1 · Verificação: 🔎 👤_

- [x] 3. Documentação e qualidade
  - [x] 3.1 Escrever o cabeçalho de responsabilidade em todos os arquivos `.ts`/`.tsx`
    - _Requisitos: 7.3 · Verificação: 🔎_
  - [x] 3.2 Escrever `docs/arquitetura.md` e atualizar "Estrutura do projeto" no README
    - _Requisitos: 7.1, 7.2 · Verificação: 👤_
  - [x] 3.3 Preencher o steering (`product.md`, `tech.md`, `architecture.md`, `clean-code.md`)
    - _Requisitos: 7.4 · Verificação: 👤_
  - [x] 3.4 Criar o script `typecheck` e fazer a verificação final
    - _Requisitos: 8.1–8.3 · Verificação: 🔎 👤_

- [ ] 4. Fechamento
  - [ ] 4.1 Ensaio de defesa: cada integrante explica a sua fatia usando `#defesa-oral`
    - _Requisitos: 7 · Verificação: 👤_
