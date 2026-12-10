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
| `shared/` | Contrato main↔renderer: canais `IPC`, `DevSetupApi` e os tipos de cada passo (`ide`, `scan`, `project`, `catalog`, `plan`, `execution`, `run`, `aiProviders`) |
| `scripts/scan/` | Coletores Python, só leitura: `ide_check.py` (passo 2), `scan.py` (passo 3), `project_reader.py` (passo 4) |
| `electron/main.ts` | Ciclo de vida do app |
| `electron/window.ts` | Criação da janela |
| `electron/preload.ts` | Expõe `window.devSetup` |
| `electron/ipc/` | Handlers finos: `project`, `machine` (passos 2–3), `plan` (4 e correção), `execution` (5–6) |
| `electron/services/` | `python.ts` roda os coletores; `ide`, `scan`; `ai/` (provedores); `plan/` (fatos, prompt, validador); `execution/` (executor, ações, cliente MCP); `run/` (subiu?); `fix/` (correção) |
| `src/App.tsx` | Compõe `useSetupFlow`, `useWizard` e o painel |
| `src/steps.ts` / `src/stepRules.ts` | Passos e regra de avanço + frase do que falta, por passo |
| `src/stepContent.tsx` | Mapa `StepId → componente` (sem `if` por id) |
| `src/hooks/` | Um hook por passo (`useIdeCheck`, `useScan`, `usePlan`, `useExecution`, `useAppRun`, `useFix`) e `useSetupFlow`, que junta tudo |
| `src/services/` | Única porta do renderer para `window.devSetup` |
| `src/components/` | Apresentação pura (props in, eventos out) |

## Princípios do fluxo

- **A IA escolhe, o catálogo define.** A IA devolve só `{ action, params, title, reason }`.
  Comando, risco e sudo saem de `shared/catalog.ts`; `plan/planValidation.ts` recusa ação,
  parâmetro ou valor fora das regras antes de qualquer execução.
- **"Subiu ou não" é regra, não IA.** `run/readiness.ts` lê o log e `run/httpProbe.ts` testa a URL.
- **Segredos não saem.** O `.env` real nunca é lido; valores digitados ficam só no `.env` do
  projeto e na máscara em memória (`services/secrets.ts`), aplicada a log, tela e IA.
- **sudo pelo sistema.** `pkexec` mostra a janela de senha do Linux; o app nunca vê a senha.
- **Caminho só do diálogo.** A pasta do projeto fica no main; o renderer não envia caminhos.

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
2. Definir a regra em `blockerByStep` (o compilador exige) e o conteúdo em `src/stepContent.tsx`.
3. Criar `ipc/x.ts` + `services/x.ts` (main), `services/` + `hooks/useX.ts` (renderer) e o componente.
4. Declarar canal e tipos em `shared/`.

## Como adicionar uma ação ao plano
1. Entrada em `shared/catalog.ts` (`ACTION_TYPES` e `CATALOG`, com as regras dos parâmetros).
2. Handler em `electron/services/execution/actions/` com `check` e `run`, registrado em `actions/index.ts`
   (o tipo `Record<ActionType, ActionHandler>` obriga).
3. Regra de contexto, se houver, em `plan/planValidation.ts`.

## Como trocar de provedor de IA
Serviço no formato da API da OpenAI: nova entrada em `shared/aiProviders.ts`. Formato próprio:
arquivo em `electron/services/ai/` que implementa `AiProvider` e entrada em `FACTORIES`.

## Testes
| Comando | O que roda | Relatório |
|---------|------------|-----------|
| `npm test` | Testes TypeScript (Vitest) em `tests/`: `shared/`, `electron/` e `src/` | — |
| `npm run test:coverage` | Os mesmos testes, com cobertura (falha abaixo de 60%) | `coverage/ts/` |
| `npm run test:scan` | Testes Python dos coletores (`scripts/scan/tests`) | — |
| `npm run test:scan:coverage` | Os mesmos testes Python, com cobertura (falha abaixo de 60%) | `coverage/python/` |

Os relatórios ficam no Git: `coverage.txt` (tabela por arquivo), `coverage-summary.json` ou
`coverage.json` e `index.html` para navegar. Rode os comandos de cobertura antes do commit que mexe
em código, para o relatório acompanhar o código.

Como os testes TypeScript se organizam:
- `tests/shared` e as funções puras de `tests/electron/pure.test.ts` e `planValidation.test.ts` não usam mock.
- Os testes do main simulam só a fronteira com o sistema: o módulo `electron`, `child_process`,
  `fetch` e o SDK do MCP. Arquivos são reais, numa pasta temporária; nada instala software nem pede sudo.
- Os testes do renderer (`tests/renderer`) rodam em jsdom com uma `window.devSetup` falsa
  (`fakeApi.ts`). `app.test.tsx` percorre os 7 passos do wizard como o dev faria.

A cobertura Python usa o pacote `coverage` (`requirements-dev.txt`), instalado num venv local:
`python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt` e depois
`PATH="$PWD/.venv/bin:$PATH" npm run test:scan:coverage`.
