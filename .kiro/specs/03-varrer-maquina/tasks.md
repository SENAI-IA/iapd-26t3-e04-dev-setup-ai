# Tasks — Varrer máquina

Base: `requirements.md` + `design.md`. Pré-requisito: spec 02, task 1 (`test:scan`,
`python.ts` e mapa de conteúdo por passo). Toda task deixa `npm run typecheck` e
`npm run test:scan` passando.

- [x] 1. Coletores Python (sem Electron)
  - [x] 1.1 Criar `scan.py`: coletores em `try/except`, `schemaVersion`, `collectedAt`, 1 JSON em stdout, diagnósticos em stderr
    - _Requisitos: 6.1–6.3 · Verificação: 🧪_
  - [x] 1.2 Criar `os_info.py` e `ports.py`
    - _Requisitos: 5.1–5.3 · Verificação: 🧪_
  - [x] 1.3 Criar `jdks.py`: leitura do `release`, deduplicação por `realpath`, JDK ativo
    - _Requisitos: 1.1–1.4 · Verificação: 🧪_
  - [x] 1.4 Criar `wildfly.py`: busca limitada e versão pelo manifesto, solto ou em `.jar`
    - _Requisitos: 3.1–3.3 · Verificação: 🧪_
  - [x] 1.5 Criar `tools.py`: Maven, Git, Docker, Compose, psql e SDKMAN, sem ANSI
    - _Requisitos: 2.1–2.3 · Verificação: 🧪_
  - [x] 1.6 Criar `services.py`: `pg_lsclusters`, `systemctl is-active docker`, acesso ao Docker
    - _Requisitos: 4.1–4.3 · Verificação: 🧪_
  - [x] 1.7 Escrever os testes unitários com arquivos e saídas falsas
    - _Requisitos: 1–7 · Verificação: 🧪_

- [x] 2. Contrato e main
  - [x] 2.1 Criar `shared/scan.ts`, o canal `scan:run` e `runScan` em `DevSetupApi`
    - _Requisitos: 6.1 · Verificação: 🔎_
  - [x] 2.2 Criar `isScanResult(value: unknown)` em `electron/services/validation.ts`
    - _Requisitos: 6.4 · Verificação: 🔎_
  - [x] 2.3 Criar `electron/services/scan.ts` e o handler em `ipc/machine.ts`; expor no preload
    - _Requisitos: 7.3, 7.4 · Verificação: 🔎_

- [x] 3. Renderer
  - [x] 3.1 Criar `runScan` em `setupServices.ts` e o estado do passo em `useMachineChecks`, sem `useEffect`
    - _Requisitos: 8.1 · Verificação: 🔎_
  - [x] 3.2 Criar `ScanReport.tsx` com os grupos da tela
    - _Requisitos: 8.2, 8.4 · Verificação: 🔎_

- [x] 4. Regra de avanço e SDKMAN
  - [x] 4.1 Criar a regra `varredura` com `hasSdkman` em `stepRules.ts`
    - DD-7
    - _Requisitos: 8.3 · Verificação: 🔎_
  - [x] 4.2 Criar `SDKMAN_INSTALL_STEPS` e o bloco "SDKMAN necessário" com botões "Copiar"
    - DD-8
    - _Requisitos: 9.1–9.4 · Verificação: 🔎_

- [ ] 5. Fechamento
  - [ ] 5.1 Verificação manual: conferir cada linha da tela contra "Fatos conferidos", varrer de novo, simular `python3` ausente, confirmar "Avançar" bloqueado antes e liberado depois
    - _Requisitos: 1–9 · Verificação: 👤_
