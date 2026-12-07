# Arquitetura — regras de organização

Objetivo: o código deve ser **desenhável num quadro em 2 minutos**. Cada pasta
tem uma responsabilidade; quem lê sabe onde procurar.

## Visão em camadas

```
 Renderer (src/)                 Preload                  Main (electron/)
 ┌──────────────────────┐   ┌───────────────┐   ┌─────────────────────────┐
 │ components (só UI)   │   │ ponte tipada  │   │ ipc/  (handlers finos)  │
 │ hooks (estado/regra) │──▶│ window.devSetup│──▶│ services/ (regra/sistema)│
 │ services (chama ponte)│  └───────────────┘   └─────────────────────────┘
 └──────────────────────┘          ▲                        ▲
            └──────── shared/ (tipos e nomes de canais IPC) ─┘
```

Dependências só apontam para baixo/para `shared/`. Nunca o contrário.

## Estrutura alvo

```
electron/
  main.ts              # só ciclo de vida do app (whenReady, window-all-closed)
  window.ts            # createWindow
  preload.ts           # expõe window.devSetup usando shared/ipc
  ipc/                 # 1 arquivo por domínio (project.ts, scan.ts, ...): registra handlers
  services/            # lógica do sistema, sem importar 'electron' quando possível
src/
  main.tsx
  App.tsx              # só composição: hooks + componentes
  steps.ts             # definição dos passos (dados)
  components/          # apresentação pura: props in, eventos out
  hooks/               # useWizard, useProjectSelection, ...
  services/            # wrappers de window.devSetup (única porta do renderer para o sistema)
  types/               # tipos só do renderer
shared/                # contrato main↔renderer: tipos e constantes de canais IPC
```

## Regras

1. **Contrato único (`shared/`).** Tipos trafegados por IPC (ex.: `SelectedProject`) e
   nomes de canais (`'project:select'`) são definidos uma vez e importados nos dois lados.
   Proibido repetir string de canal ou shape de objeto em dois arquivos.
2. **Handlers IPC finos.** `ipc/*.ts` só valida entrada, chama um service e devolve o
   resultado. A regra fica em `services/`.
3. **Componentes não conhecem o sistema.** Nenhum componente acessa `window.devSetup`,
   `fetch` ou IPC. Recebem props e emitem callbacks.
4. **Estado e regras de fluxo em hooks.** `App.tsx` não contém regra de negócio. Regra
   como "este passo só avança se X" fica na definição do passo ou no hook do wizard.
5. **Sem `if (step.id === '...')` espalhado.** Específico de passo vai para um mapa
   `id → comportamento` ou para a definição do passo. `Step.id` é um tipo união (`StepId`).
6. **Um motivo para mudar por arquivo (SRP).** Arquivo que mistura criar janela + IPC +
   acesso a disco deve ser dividido.
7. **Provedores de IA atrás de interface.** Quando chegar o passo de plano, existe uma
   interface `AiProvider` e implementações (Claude, OpenAI). Nada de `if (provider === ...)`
   no resto do código.
8. **Erros explícitos.** Chamadas IPC que podem falhar retornam resultado tipado
   (`{ ok: true, data } | { ok: false, error }`) ou são tratadas com `try/catch` no
   service do renderer. Nada de falha silenciosa.
9. **Feature nova = fatia nova.** Cada passo do wizard cresce como um conjunto
   `ipc/x.ts` + `services/x.ts` + `hooks/useX.ts` + `components/X.tsx`.

## Antes de criar um arquivo, pergunte
- Qual é a única responsabilidade dele, em uma frase?
- Alguém da camada errada precisaria importá-lo? Se sim, está no lugar errado.
