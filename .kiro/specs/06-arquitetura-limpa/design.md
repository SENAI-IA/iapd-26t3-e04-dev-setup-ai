# Design — Arquitetura limpa

Base: `requirements.md` e `.kiro/steering/architecture.md`.

## Decisões

**DD-1 — Pasta `shared/` em vez de duplicar tipos.**
Alternativas: duplicar (atual), gerar tipos, ou `shared/`. Escolhida `shared/` por ser
a mais simples: arquivos TS puros, sem build extra. Exige incluir `shared` no
`tsconfig` e conferir que `vite-plugin-electron` resolve o import (caminho relativo).

**DD-2 — Hooks próprios, sem biblioteca de estado.**
O estado é pequeno (passo atual, desbloqueio, projeto). `useState` em dois hooks
basta e é fácil de explicar. Redux/Zustand seriam excesso (RC-2).

**DD-3 — Regra de avanço por passo.**
`steps.ts` continua sendo dados. As regras ficam num mapa tipado, separado dos dados
visuais, para o compilador exigir uma regra por `StepId`:

```ts
// src/stepRules.ts
export interface WizardContext { project: SelectedProject | null }
export const canAdvanceByStep: Record<StepId, (ctx: WizardContext) => boolean> = {
  projeto:   (ctx) => ctx.project !== null,
  ide:       () => true,
  varredura: () => true,
  plano:     () => true,
  instalacao:() => true,
  execucao:  () => true,
  validacao: () => true,
};
```
Ao implementar os passos 2–7, cada um ajusta apenas sua linha.

**DD-4 — Resultado tipado nas fronteiras.**
O service do renderer converte exceções do IPC em um resultado simples:
`{ ok: true, project } | { ok: false, message }`, que o hook traduz em estado de erro
para o `ProjectPicker`.

## Contrato compartilhado

```ts
// shared/ipc.ts
export const IPC = { PROJECT_SELECT: 'project:select' } as const;

// shared/types.ts
export interface SelectedProject { path: string; name: string; isMaven: boolean }
export interface DevSetupApi {
  versions: { node: string; chrome: string; electron: string };
  selectProject: () => Promise<SelectedProject | null>;
}
```
`window.d.ts` declara `Window.devSetup: DevSetupApi`. O `preload` implementa
`DevSetupApi` (o compilador garante que main/preload/renderer concordam).

## Fluxo ponta a ponta — selecionar projeto

```
ProjectPicker (clique)
  → useProjectSelection.select()
    → projectService.select()            [src/services]
      → window.devSetup.selectProject()  [preload]
        → ipcRenderer.invoke(IPC.PROJECT_SELECT)
          → ipc/project.ts (handler fino)
            → services/project.ts: abre diálogo, detecta pom.xml
  ← SelectedProject | null | erro
```

## Hooks

```ts
useWizard(canAdvance: boolean) → { current, unlocked, progress, step,
                                   isFirst, isLast, goPrev, goNext, goToStep }
useProjectSelection() → { project, selecting, error, select }
```
`App.tsx` calcula `canAdvance = canAdvanceByStep[step.id]({ project })`. Como o hook
do wizard precisa do passo atual para isso, `useWizard` recebe a função de regra
(`(stepId) => boolean`) em vez do booleano, evitando dependência circular.

## Fora de escopo
Testes automatizados (não solicitados), implementação dos passos 2–7, lint/prettier.
