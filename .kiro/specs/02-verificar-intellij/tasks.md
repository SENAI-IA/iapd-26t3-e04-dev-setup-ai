# Tasks — Verificar IntelliJ

Base: `requirements.md` + `design.md`. Toda task deixa `npm run typecheck` passando; as
tasks Python deixam `npm run test:scan` passando.

- [x] 1. Base compartilhada (reaproveitada pela spec 03)
  - [x] 1.1 Criar o script `test:scan` no `package.json`
    - _Requisitos: — · Verificação: 🧪_
  - [x] 1.2 Criar `electron/services/python.ts` com `execFile('python3', ...)` sem shell, timeout, `JSON.parse` e erros tipados
    - _Requisitos: 5.3 · Verificação: 🔎_
  - [x] 1.3 Criar o mapa de conteúdo por passo, removendo `step.id === 'projeto'`
    - _Requisitos: — · Verificação: 🔎_

- [x] 2. Coletor Python
  - [x] 2.1 Detectar instalações, versão, edição e launcher via `product-info.json` e comparar com `MIN_MCP_VERSION`
    - DD-2, DD-3
    - _Requisitos: 1.1–1.4, 2.1 · Verificação: 🧪_
  - [x] 2.2 Detectar IDE em execução, projeto aberto e MCP ativo
    - DD-4, DD-5, DD-6
    - _Requisitos: 3.1, 4.1–4.3 · Verificação: 🧪_
  - [ ] 2.3 Validar numa instalação 2025.2+ o caminho `/sse` do MCP e o atraso do `recentProjects.xml`; ajustar o design e remover os `[A VALIDAR]`
    - _Requisitos: 3.1, 4.1 · Verificação: 👤_
  - [x] 2.4 Criar `ide_check.py <pasta>` e os testes com arquivos falsos
    - _Requisitos: 1–5 · Verificação: 🧪_

- [x] 3. Contrato e main
  - [x] 3.1 Criar `shared/ide.ts`, os canais `ide:check` e `ide:open-project` e as funções em `DevSetupApi`
    - _Requisitos: 6.4 · Verificação: 🔎_
  - [x] 3.2 Guardar a pasta do diálogo em `getSelectedProjectPath()`
    - _Requisitos: 3.4 · Verificação: 🔎_
  - [x] 3.3 Criar `electron/services/ide.ts` e os handlers em `electron/ipc/machine.ts`; registrar no `main.ts` e expor no preload
    - DD-7
    - _Requisitos: 3.3, 5.1–5.3 · Verificação: 🔎_

- [x] 4. Renderer
  - [x] 4.1 Criar `checkIde`/`openProjectInIde` em `setupServices.ts` e o estado do passo em `useMachineChecks` (verificar, abrir, carregando, erro), sem `useEffect`
    - _Requisitos: 3.5, 5.1, 5.2 · Verificação: 🔎_
  - [x] 4.2 Criar `IdeStatus.tsx` com as 4 linhas, o botão de abrir e a frase do bloqueio
    - _Requisitos: 1–4, 6.2 · Verificação: 🔎_

- [x] 5. Regra de avanço
  - [x] 5.1 Renomear o passo `ide` para "Verificar IntelliJ" e criar `isIdeReady` e `describeIdeBlocker`
    - DD-10
    - _Requisitos: 6.1–6.3 · Verificação: 🔎_

- [ ] 6. Fechamento
  - [ ] 6.1 Verificação manual do "Avançar" em cada cenário
    - _Requisitos: 6 · Verificação: 👤_

    | Cenário | Avançar |
    |---------|---------|
    | Antes de clicar em "Verificar IntelliJ" | bloqueado |
    | Sem IntelliJ | bloqueado |
    | 2025.1 | bloqueado |
    | 2025.2+, outro projeto aberto, este não | bloqueado |
    | 2025.2+, projeto aberto, MCP desligado | bloqueado |
    | 2025.2+, projeto aberto, MCP ativo | liberado |
    | Liberado, voltar ao passo 1 e trocar de projeto | bloqueado |
