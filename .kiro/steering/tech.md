# Tech — DevSetup AI

## Stack
Electron 33 + React 18 + TypeScript 5 (strict) + Vite 5. Sem biblioteca de estado,
roteador ou UI kit: só o necessário. Nova dependência exige justificativa curta no PR.

## Comandos
- `npm run dev`: abre o app com hot reload.
- `npm run build`: `tsc` + `vite build`. Deve passar antes de qualquer commit.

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
