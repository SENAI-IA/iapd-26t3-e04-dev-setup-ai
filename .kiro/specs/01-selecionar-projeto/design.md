# Design — Selecionar projeto e navegar no wizard

Base: `requirements.md` desta spec, `.kiro/steering/architecture.md` e `clean-code.md`.

## Visão geral

A fatia segue o padrão do app: componente → hook → service do renderer → preload →
handler IPC → service do main. O wizard é um hook (`useWizard`) que recebe a regra de
avanço de fora, para não conhecer nenhum passo específico.

## Arquitetura

```
ProjectPicker (clique)
  → useProjectSelection.select()            [src/hooks]
    → projectService.selectProject()        [src/services]  converte erro em resultado tipado
      → window.devSetup.selectProject()     [preload]
        → ipcRenderer.invoke(IPC.PROJECT_SELECT)
          → ipc/project.ts                  handler fino
            → services/project.ts           diálogo nativo + pom.xml + guarda a pasta
  ← SelectedProject | null

App.tsx
  → useSetupFlow()                          junta o estado de todos os passos em WizardContext
  → useWizard((id) => canAdvanceByStep(id, context))
  → renderStepContent(flow)[step.id]        mapa StepId → componente
```

## Componentes e interfaces

| Arquivo | Responsabilidade |
|---------|------------------|
| `electron/services/project.ts` | `pickProject()`, `inspectProject(path)`, `getSelectedProjectPath()` |
| `electron/ipc/project.ts` | Registra `IPC.PROJECT_SELECT` e delega |
| `src/services/projectService.ts` | Única porta do renderer para a seleção |
| `src/hooks/useProjectSelection.ts` | `project`, `selecting`, `error`, `select` |
| `src/hooks/useWizard.ts` | `current`, `unlocked`, `progress`, `canAdvance`, `completed`, navegação |
| `src/steps.ts` | Dados dos passos (id, título, descrição, ícone) |
| `src/stepRules.ts` | `WizardContext`, `blockerByStep`, `canAdvanceByStep` |
| `src/stepContent.tsx` | Mapa `StepId → conteúdo` |
| `src/components/ProjectPicker.tsx`, `Stepper.tsx`, `StepPanel.tsx` | Apresentação pura |

## Modelos de dados

```ts
// shared/types.ts
export interface SelectedProject { path: string; name: string; isMaven: boolean }

// src/steps.ts
export type StepId = 'projeto' | 'ide' | 'varredura' | 'plano' | 'instalacao' | 'execucao' | 'validacao';

// src/services/projectService.ts
export type SelectProjectResult =
  | { ok: true; project: SelectedProject | null }   // null = dev cancelou
  | { ok: false; message: string };
```

## Decisões

**DD-1 — Regra de avanço como frase do que falta.** `blockerByStep: Record<StepId, (ctx) => string | null>`
devolve `null` quando o passo pode avançar e, caso contrário, a frase exibida ao dev.
`canAdvanceByStep` é `blocker === null`. Assim a regra e a mensagem nunca divergem, e o
`Record` obriga uma regra por passo (req. 3.1, 3.2).

**DD-2 — `useWizard` não conhece os passos.** Recebe `canAdvanceFrom(stepId)`. Não há
`if (step.id === ...)` no hook nem no `App.tsx` (regra 5 do `architecture.md`).

**DD-3 — Passo liberado = índice máximo alcançado.** `unlocked` guarda o maior índice já
liberado por "Avançar". `goToStep(i)` só aceita `i <= unlocked` (req. 2.3).

**DD-4 — A pasta fica no main.** `pickProject()` guarda `selectedProjectPath`. Os serviços
dos passos 2 a 7 chamam `getSelectedProjectPath()` em vez de receber caminho por IPC
(req. 4.3; `clean-code.md`: entrada do renderer não é confiável).

## Tratamento de erros

| Situação | Comportamento |
|----------|---------------|
| Dev cancela o diálogo | Handler devolve `null`; o hook mantém o projeto anterior |
| IPC lança exceção | `projectService` devolve `{ ok: false, message }`; o `ProjectPicker` mostra a mensagem |
| Pasta sem `pom.xml` | Aceita, com aviso; `blockerByStep.projeto` bloqueia o avanço |

## Estratégia de testes

Não há testes automatizados em TypeScript (decisão de 07/12 na spec 04). A conferência é
`npm run typecheck` e o roteiro manual da task 4.1.

## Riscos

- O `useSetupFlow` concentra o estado de todos os passos. Se crescer demais, dividir por passo.
