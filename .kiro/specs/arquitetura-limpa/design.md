# Design — Arquitetura limpa

Base: `requirements.md` e `.kiro/steering/architecture.md`.

## Visão geral

Três processos do Electron, cada um com uma responsabilidade, e uma pasta `shared/` com
o contrato entre eles. Dependências só apontam para baixo ou para `shared/`.

## Arquitetura

```
 Renderer (src/)                 Preload                  Main (electron/)
 ┌──────────────────────┐   ┌────────────────┐   ┌─────────────────────────┐
 │ components (só UI)   │   │ ponte tipada   │   │ ipc/  (handlers finos)  │
 │ hooks (estado/regra) │──▶│ window.devSetup│──▶│ services/ (regra/sistema)│
 │ services (chama ponte)│  └────────────────┘   └─────────────────────────┘
 └──────────────────────┘          ▲                        ▲
            └──────── shared/ (tipos e nomes de canais IPC) ─┘
```

Cada passo do wizard cresce como uma fatia: `ipc/x.ts` + `services/x.ts` + `hooks/useX.ts`
+ `components/X.tsx`. O fluxo de "Selecionar projeto" é o exemplo da defesa:

```
ProjectPicker (clique)
  → useProjectSelection.select()
    → projectService.selectProject()     [src/services]
      → window.devSetup.selectProject()  [preload]
        → ipcRenderer.invoke(IPC.PROJECT_SELECT)
          → ipc/project.ts (handler fino)
            → services/project.ts: abre diálogo, detecta pom.xml
  ← SelectedProject | null | erro
```

## Componentes e interfaces

| Pasta | Pode importar | Não pode |
|-------|---------------|----------|
| `src/components/` | props e tipos | `window.devSetup`, IPC, `fetch` |
| `src/hooks/` | `src/services/`, `shared/` | `window.devSetup` direto |
| `src/services/` | `window.devSetup`, `shared/` | componentes |
| `electron/preload.ts` | `contextBridge`, `ipcRenderer`, `shared/` | `fs`, `child_process` |
| `electron/ipc/` | `services/`, `shared/` | regra de negócio |
| `electron/services/` | Node, Electron, `shared/` | renderer |

## Modelos de dados

```ts
// shared/ipc.ts
export const IPC = { PROJECT_SELECT: 'project:select', /* ... um por canal */ } as const;

// shared/types.ts
export interface DevSetupApi {
  versions: { node: string; chrome: string; electron: string };
  selectProject: () => Promise<SelectedProject | null>;
  // ... uma função por canal, tipada
}
```

`src/types/window.d.ts` declara `Window.devSetup: DevSetupApi`. O preload implementa
`DevSetupApi`, então o compilador garante que main, preload e renderer concordam.

## Decisões

**DD-1 — Pasta `shared/` em vez de duplicar tipos.** Alternativas: duplicar, gerar tipos ou
`shared/`. Escolhida `shared/` por ser a mais simples: arquivos TS puros, sem build extra.

**DD-2 — Hooks próprios, sem biblioteca de estado.** O estado é pequeno; `useState` em hooks
basta e é fácil de explicar. Redux ou Zustand seriam excesso.

**DD-3 — Regra de avanço por passo.** As regras ficam num `Record<StepId, regra>` separado
dos dados visuais (`src/stepRules.ts`), para o compilador exigir uma regra por passo. Ao
implementar cada passo, só a linha dele muda (ver spec 01, DD-1).

**DD-4 — Resultado tipado nas fronteiras.** Os services do renderer convertem exceções do
IPC em `{ ok: true, ... } | { ok: false, message }` (`src/services/bridge.ts`).

**DD-5 — `useWizard` recebe a regra como função.** `useWizard((stepId) => boolean)` em vez de
um booleano, evitando dependência circular entre o hook e o passo atual.

## Tratamento de erros

Toda chamada à ponte passa por `bridge.ts`, que transforma exceção em resultado de erro com
mensagem em português. Não há `catch` vazio (`clean-code.md`).

## Estratégia de testes

- 🔎 `npm run typecheck` e `npm run build`.
- 🔎 Busca no código por violações: `window.devSetup` fora de `src/services/`, string de canal fora de `shared/ipc.ts`.
- 👤 Roteiro manual do req. 8.3.

## Riscos

- Com os passos 2 a 7, `src/services/setupServices.ts` e `src/hooks/useSetupFlow.ts`
  cresceram e reúnem vários passos. É uma concessão à regra 9 do `architecture.md`
  ("feature nova = fatia nova"); dividir por passo se ficarem difíceis de explicar.
