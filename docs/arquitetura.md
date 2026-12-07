# Arquitetura — DevSetup AI

O app tem três processos do Electron. O renderer (interface) nunca acessa o sistema direto:
pede ao preload, que repassa ao main.

```
 Renderer (src/)                   Preload                 Main (electron/)
 ┌───────────────────────┐   ┌────────────────┐   ┌──────────────────────────┐
 │ components (só UI)    │   │ window.devSetup│   │ ipc/      handlers finos │
 │ hooks (estado/regras) │──▶│ (contextBridge)│──▶│ services/ regra/sistema  │
 │ services (chamam ponte)│  └────────────────┘   └──────────────────────────┘
 └───────────────────────┘           ▲                         ▲
             └──────── shared/ (tipos e canais IPC) ───────────┘
```

| Pasta | Responsabilidade |
|-------|------------------|
| `shared/` | Contrato main↔renderer: `IPC` (canais) e tipos (`SelectedProject`, `DevSetupApi`) |
| `electron/main.ts` | Ciclo de vida do app |
| `electron/window.ts` | Criação da janela |
| `electron/preload.ts` | Expõe `window.devSetup` |
| `electron/ipc/` | Registra handlers IPC por domínio |
| `electron/services/` | Lógica do sistema (diálogo, leitura de `pom.xml`) |
| `src/App.tsx` | Compõe hooks e componentes |
| `src/steps.ts` / `src/stepRules.ts` | Definição dos passos e regra de avanço de cada um |
| `src/hooks/` | `useWizard` (navegação) e `useProjectSelection` (projeto) |
| `src/services/` | Única porta do renderer para `window.devSetup` |
| `src/components/` | Apresentação pura (props in, eventos out) |

## Fluxo ponta a ponta: selecionar projeto

```
ProjectPicker (clique)
  → useProjectSelection.select()
    → projectService.selectProject()        [src/services]
      → window.devSetup.selectProject()     [preload]
        → ipcRenderer.invoke(IPC.PROJECT_SELECT)
          → ipc/project.ts                  [handler fino]
            → services/project.ts           [diálogo + detecção de pom.xml]
  ← SelectedProject | null (cancelou) | erro com mensagem
```

## Como adicionar um passo novo
1. Incluir o id em `StepId` e o item em `STEPS` (`src/steps.ts`).
2. Definir a regra em `canAdvanceByStep` (o compilador exige).
3. Criar `ipc/x.ts` + `services/x.ts` (main), `services/x.ts` + `hooks/useX.ts` (renderer) e o componente.
4. Declarar canal e tipos em `shared/`.
