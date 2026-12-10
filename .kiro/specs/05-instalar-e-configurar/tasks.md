# Tasks — Instalar e configurar

Base: `requirements.md` + `design.md`. Pré-requisito: specs 02, 03 e 04 (catálogo,
`PlanStep`, plano aprovado, `mcpUrl`). Toda task deixa `npm run typecheck` passando.

- [x] 1. Base de execução
  - [x] 1.1 Criar `shared/execution.ts`, os canais `exec:*` e `onExecEvent` no preload
    - _Requisitos: 1.4 · Verificação: 🔎_
  - [x] 1.2 Criar `process.ts`: `spawn` sem shell, linhas em tempo real, últimas 200 linhas, `SIGTERM` → `SIGKILL`, `maskSecrets`
    - _Requisitos: 1.3, 1.5, 5.7 · Verificação: 🔎_
  - [ ] 1.3 Testar o `pkexec` na máquina de desenvolvimento: janela do polkit no Cinnamon e códigos de saída ao cancelar; remover o `[A VALIDAR]` do DD-3
    - _Requisitos: 4.1, 4.3 · Verificação: 👤_
  - [x] 1.4 Criar `runner.ts`: verificar → executar → verificar, parada na falha, retry, skip, confirmação, cancel; log JSONL
    - _Requisitos: 1, 2, 3.1–3.3, 7 · Verificação: 🔎_

- [x] 2. Ações (uma task por grupo, cada uma conferida na mão)
  - [x] 2.1 `sdkman.install` e `sdkman.setDefault`, conferidos com `java 21.0.10-tem`
    - _Requisitos: 4.4 · Verificação: 👤_
  - [x] 2.2 `apt.install`, `service.start` e `docker.addUserToGroup` com `pkexec`
    - _Requisitos: 4.1–4.3 · Verificação: 🔎_
  - [x] 2.3 `wildfly.download` com SHA-1 e extração em `~/dev/server/`
    - _Requisitos: 8.1 · Verificação: 👤_
  - [x] 2.4 `env.createFromExample` com formulário, `.gitignore` e permissão `600`
    - _Requisitos: 5.1–5.6 · Verificação: 👤_
  - [x] 2.5 `mcpClient.ts` e `ide.createRunConfig` nos dois `kind` (DD-7, DD-8)
    - _Requisitos: 6.2, 6.3 · Verificação: 🔎_
  - [x] 2.6 `maven.build`, `manual` e `ide.setProjectJdk`
    - _Requisitos: 6.1 · Verificação: 🔎_
  - [x] 2.7 `maven.installSettings` com backup do arquivo atual
    - O README do sgn3 manda copiar `docker/settings.xml` para `~/.m2` (mirror do Nexus). `[A VALIDAR]` numa máquina sem `~/.m2/settings.xml`
    - _Requisitos: 8.1 · Verificação: 👤_

- [x] 3. Renderer
  - [x] 3.1 Criar `useExecution` com a assinatura de eventos no `useEffect`, com comentário do motivo
    - _Requisitos: 1.4 · Verificação: 🔎_
  - [x] 3.2 Criar `ExecutionView.tsx`, `EnvForm.tsx` e a faixa de aviso de sudo
    - _Requisitos: 1.4, 3.2, 4.2, 5.1–5.3 · Verificação: 🔎_

- [x] 4. Regra de avanço
  - [x] 4.1 Criar a regra `instalacao` (DD-10)
    - _Requisitos: 9.1–9.3 · Verificação: 🔎_

- [x] 5. Diagnóstico da IA para passo que falhou
  - [x] 5.1 Criar `fix/fixRequest.ts`, `fix/stepFix.ts`, `applyStepFix` no runner, evento `steps-added`, `useStepDiagnosis` e `StepDiagnosisView` (DD-11)
    - `[A VALIDAR]` com chave real, no erro de certificado do Nexus
    - _Requisitos: 3.4 · Verificação: 🔎_

- [ ] 6. Fechamento
  - [ ] 6.1 Verificação manual com o plano do sgn3
    - JDK 21.0.10-tem via SDKMAN, `.env` com `DATABASE_*`, run config, um passo `manual`; repetir a instalação e conferir que tudo vira "já estava ok"; cancelar um passo; recusar a senha do `pkexec`; conferir que nenhuma senha aparece no log
    - _Requisitos: 1–9 · Verificação: 👤_
