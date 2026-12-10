# Tech — DevSetup AI

## Stack
Electron 33 + React 18 + TypeScript 5 (strict) + Vite 5. Sem biblioteca de estado,
roteador ou UI kit: só o necessário. Nova dependência exige justificativa curta no PR.

Dependências de runtime além do React:
- `@modelcontextprotocol/sdk` (1.32.2): cliente MCP para falar com o IntelliJ. O protocolo
  exige handshake, sessão e SSE; a biblioteca oficial evita reimplementar isso. Usada só em
  `electron/services/execution/mcpClient.ts`.

Python 3 (só biblioteca padrão) roda os coletores de `scripts/scan/`.

Dependências só de desenvolvimento para testes: `vitest` e `@vitest/coverage-v8` (testes e cobertura
TypeScript, usam a mesma configuração do Vite), `jsdom` e `@testing-library/react` (renderizar os
componentes React sem Electron). Para a cobertura Python, `coverage` em `requirements-dev.txt`.

## Comandos
- `npm run dev`: abre o app com hot reload.
- `npm run build`: `tsc` + `vite build`. Deve passar antes de qualquer commit.
- `npm test`: testes TypeScript (Vitest).
- `npm run test:coverage`: testes TypeScript com cobertura mínima de 60%; relatório em `coverage/ts/`.
- `npm run test:scan`: testes dos coletores Python.
- `npm run test:scan:coverage`: testes Python com cobertura mínima de 60%; relatório em `coverage/python/`.

## Processos do Electron
| Pasta | Processo | Pode usar |
|-------|----------|-----------|
| `electron/` | main (Node) | `fs`, `child_process`, `dialog`, APIs do Electron |
| `electron/preload.ts` | preload | apenas `contextBridge` + `ipcRenderer` |
| `src/` | renderer (React) | somente `window.devSetup` para falar com o sistema |

`contextIsolation: true` e `nodeIntegration: false` não mudam.

## Idioma
- Texto de interface, comentários e docs: português.
- Identificadores de código (variáveis, funções, tipos): inglês.
- Commits: seguir o steering `commits`.

Regras de organização e estilo: ver `architecture.md` e `clean-code.md`.
