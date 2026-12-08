# Tasks — Varredura da máquina

Base: `requirements.md` + `design.md`. Pré-requisito: spec 07 implementada até a T7
(cria `test:scan`, `electron/services/python.ts` e o mapa de conteúdo por passo).
Verificação por tarefa: `npm run build` e `npm run test:scan` passam.

## Fase 1 — Coletores Python (sem Electron)

- [x] **T1 — `scripts/scan/scan.py`**: roda os coletores em `try/except`, junta com
  `schemaVersion` e `collectedAt`, imprime 1 JSON em stdout; diagnósticos em stderr. _Req 6.1–6.3_
- [x] **T2 — `collectors/os_info.py` e `collectors/ports.py`**. _Req 5_
- [x] **T3 — `collectors/jdks.py`**: leitura do `release`, deduplicação por `realpath`,
  JDK ativo. _Req 1_
- [x] **T4 — `collectors/wildfly.py`**: busca limitada e versão pelo manifesto (arquivo
  solto ou `.jar`). Medir o tempo da busca nesta máquina. _Req 3_
- [x] **T5 — `collectors/tools.py`**: Maven, Git, Docker, Compose, psql, SDKMAN, sem ANSI. _Req 2_
- [x] **T6 — `collectors/services.py`**: `pg_lsclusters`, `systemctl is-active docker`,
  acesso ao Docker. _Req 4_
- [x] **T7 — Testes unitários** com JDK falso (`release`), WildFly falso nos dois formatos
  de manifesto, saída de `mvn -v` com ANSI, saída de `pg_lsclusters`, e um coletor que
  lança exceção sem derrubar a varredura. _Req 1–7_

## Fase 2 — Contrato e main

- [x] **T8 — `shared/scan.ts`** (DD-5), `IPC.SCAN_RUN = 'scan:run'`, `runScan` em `DevSetupApi`.
- [x] **T9 — `electron/services/scanValidation.ts`** com `isScanResult(value: unknown)`. _Req 6.4_
- [x] **T10 — `electron/services/scan.ts`** (via `python.ts`, mensagens do DD-6) e
  `electron/ipc/scan.ts`; registrar em `main.ts`; expor no `preload.ts`. _Req 7.3–7.4_

## Fase 3 — Renderer

- [x] **T11 — `src/services/scanService.ts`** e **`src/hooks/useScan.ts`** (`status`,
  `result`, `error`, `run`; sem `useEffect`). _Req 8.1_
- [x] **T12 — `src/components/ScanReport.tsx`** com os grupos da seção "Tela", estilos
  sobre os tokens de `theme.css`. _Req 8.2, 8.4_
- [x] **T13 — Regra `varredura` em `stepRules.ts`** (com `hasSdkman`) e conteúdo no mapa de
  passos. _Req 8.3 · DD-7_
- [x] **T13a — Bloco "SDKMAN necessário"**: `src/prerequisites.ts` com
  `SDKMAN_INSTALL_STEPS` e o bloco no `ScanReport` com botões "Copiar". _Req 9 · DD-8_

## Fase 4 — Fechamento

- [ ] **T14 — Verificação manual** nesta máquina, conferindo cada linha contra a tabela
  "Fatos conferidos" do `requirements.md`; repetir a varredura; simular `python3`
  ausente; confirmar "Avançar" bloqueado antes e liberado depois. Atualizar
  `docs/arquitetura.md` com a fatia e marcar ✅ no `requirements.md`.

## Rastreabilidade

| Req | Tarefas |
|-----|---------|
| 1 | T3, T7 |
| 2 | T5, T7 |
| 3 | T4, T7 |
| 4 | T6, T7 |
| 5 | T2 |
| 6 | T1, T9 |
| 7 | T1, T7, T10 |
| 8 | T11, T12, T13 |
