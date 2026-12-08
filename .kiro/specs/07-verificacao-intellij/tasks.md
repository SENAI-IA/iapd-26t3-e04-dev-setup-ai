# Tasks — Verificação do IntelliJ

Base: `requirements.md` + `design.md`. Verificação por tarefa: `npm run build` passa e,
nas tarefas Python, `npm run test:scan` passa.

## Fase 0 — Base compartilhada (reaproveitada pela spec 02)

- [x] **T0a — Script `test:scan`** no `package.json`
  (`python3 -m unittest discover -s scripts/scan/tests -t .`).
- [x] **T0b — `electron/services/python.ts`**: `runPythonScript(script, args)` com
  `execFile('python3', ...)` sem shell, timeout, `JSON.parse` e erros tipados
  (`python-missing`, `timeout`, `invalid-output`, `failed`).
- [x] **T0c — Mapa de conteúdo por passo no `App.tsx`** (`Partial<Record<StepId, ReactNode>>`),
  removendo `step.id === 'projeto'` (regra 5 do `architecture.md`).

## Fase 1 — Coletor

- [x] **T1 — `collectors/intellij.py`**: instalações (DD-2), versão, edição e launcher via
  `product-info.json`, comparação com `MIN_MCP_VERSION` (DD-3). _Req 1, 2_
- [x] **T2 — IDE em execução, projeto aberto e MCP ativo** (DD-4, DD-6, DD-5) no mesmo
  módulo. _Req 3.1, 4_
- [x] **T3 — `scripts/scan/ide_check.py <pasta>`** imprimindo `IdeCheckResult` em JSON +
  testes unitários com `product-info.json` e `recentProjects.xml` falsos (2025.1 → sem
  MCP; 2025.2 → com MCP; projeto aberto e fechado; `$USER_HOME$` expandido). _Req 1–5_
- [ ] **T4 — Validar numa instalação 2025.2+**: caminho `/sse` do MCP (DD-5) e atraso de
  gravação do `recentProjects.xml` (DD-6). Ajustar o design e remover os `[A VALIDAR]`. _Req 3.1, 4.1_

## Fase 2 — Contrato e main

- [x] **T5 — `shared/ide.ts`** (DD-8), `IPC.IDE_CHECK = 'ide:check'`,
  `IPC.IDE_OPEN_PROJECT = 'ide:open-project'`, `checkIde` e `openProjectInIde` em `DevSetupApi`.
- [x] **T6 — `getSelectedProjectPath()` em `electron/services/project.ts`**: guardar a pasta
  escolhida no diálogo. _Req 3.4 · DD-7_
- [x] **T7 — `electron/services/ide.ts`**: `checkIde()` (roda o coletor com a pasta guardada
  e memoriza o launcher) e `openProjectInIde()` (`spawn` sem shell, DD-7);
  `electron/ipc/ide.ts`; registrar em `main.ts`; expor no `preload.ts`. _Req 3.3, 5_

## Fase 3 — Renderer

- [x] **T8 — `src/services/ideService.ts`** e **`src/hooks/useIdeCheck.ts`** (`check`,
  `openProject`, estados de carregamento e erro; sem `useEffect`, DD-9). _Req 3.5, 5.1–5.2_
- [x] **T9 — `src/components/IdeStatus.tsx`** com as 4 linhas da seção "Tela", o botão de
  abrir projeto e a frase do bloqueio. _Req 1–4, 6.2_
- [x] **T10 — `steps.ts`**: passo `ide` vira "Verificar IntelliJ" / "Confere o IntelliJ, abre
  o projeto e verifica o MCP Server."; `isIdeReady` e `describeIdeBlocker` em
  `stepRules.ts` (DD-10); conteúdo no mapa de passos do `App.tsx`. _Req 6_

## Fase 4 — Fechamento

- [ ] **T11 — Verificação manual**, conferindo o "Avançar" em cada cenário:

  | Cenário | Avançar |
  |---------|---------|
  | Antes de clicar em "Verificar IntelliJ" | bloqueado |
  | Sem IntelliJ | bloqueado |
  | 2025.1 (esta máquina) | bloqueado |
  | 2025.2+, IDE fechada → "Abrir projeto" → verificar | depende do MCP |
  | 2025.2+, outro projeto aberto, este não | bloqueado |
  | 2025.2+, projeto aberto, MCP desligado | bloqueado |
  | 2025.2+, projeto aberto, MCP ativo | liberado |
  | Liberado, voltar ao passo 1 e trocar de projeto | bloqueado |

  Marcar ✅ no `requirements.md`.

## Rastreabilidade

| Req | Tarefas |
|-----|---------|
| 1 | T1, T3, T9 |
| 2 | T1, T3, T9 |
| 3 | T2, T3, T4, T6, T7, T8, T9 |
| 4 | T2, T3, T4, T9 |
| 5 | T3, T7, T8 |
| 6 | T10, T11 |
