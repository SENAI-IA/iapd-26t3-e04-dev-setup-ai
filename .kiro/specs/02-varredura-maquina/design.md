# Design — Varredura da máquina

Base: `requirements.md` desta spec, spec 07 (passo 2), `.kiro/steering/architecture.md`
e `clean-code.md`. Fatia: `scripts/scan/` + `ipc/scan.ts` + `services/scan.ts` +
`hooks/useScan.ts` + `components/ScanReport.tsx`.

Pré-requisitos criados pela spec 07 e reaproveitados aqui: script `test:scan`,
`electron/services/python.ts` (execução de script Python com timeout e erros tipados) e
o mapa de conteúdo por passo no `App.tsx`.

## Fluxo

```
ScanReport (botão "Iniciar varredura")
  → useScan.run()                         [src/hooks]
    → scanService.runScan()               [src/services]
      → window.devSetup.runScan()         [preload]
        → ipcRenderer.invoke(IPC.SCAN_RUN)
          → ipc/scan.ts (handler fino)
            → services/scan.ts → python.ts: execFile('python3', [scan.py]) + isScanResult()
              → scripts/scan/scan.py: roda cada coletor e imprime 1 JSON
  ← ScanResponse
```

## Decisões

**DD-1 — Python só com a biblioteca padrão.** `shutil.which`, `subprocess.run` (lista de
argumentos, `timeout=5`), `socket`, `zipfile`, `os`, `re`, `json`. Nada de `pip install`.

**DD-2 — Um módulo por grupo de fatos.** `scan.py` só orquestra: chama cada coletor em
`try/except`, junta o resultado e registra falhas em `errors[]`.

```
scripts/scan/
  scan.py               # ponto de entrada da varredura
  ide_check.py          # ponto de entrada do passo 2 (spec 07)
  collectors/
    os_info.py          # req. 5.1–5.2
    jdks.py             # req. 1
    tools.py            # req. 2
    wildfly.py          # req. 3
    services.py         # req. 4
    ports.py            # req. 5.3
    intellij.py         # spec 07 (não é chamado pelo scan.py)
  tests/test_*.py       # unittest, com arquivos e saídas falsas
```

**DD-3 — Como detectar cada item.**

| Item | Detecção | Versão |
|------|----------|--------|
| JDKs | Diretórios em `/usr/lib/jvm/*` e `~/.sdkman/candidates/java/*` com `bin/java`; agrupar por `realpath`; ignorar `current` | Arquivo `release` do JDK (`JAVA_VERSION="17.0.18"`), sem executar `java` |
| JDK ativo | `realpath(which java)` → sobe até a raiz do JDK | — |
| Maven | `which mvn` | `mvn -v`, 1ª linha, sem ANSI |
| Git | `which git` | `git --version` |
| Docker | `which docker` | `docker --version` |
| Docker Compose | `docker compose version` (plugin v2) | mesma saída |
| Cliente PostgreSQL | `which psql` | `psql --version` |
| SDKMAN | `~/.sdkman/bin/sdkman-init.sh` (é função de shell, não binário) | `~/.sdkman/var/version` |
| WildFly | Diretórios com `jboss-modules.jar` + `bin/standalone.sh` (DD-4) | Manifesto do módulo `org/jboss/as/product/main` (DD-4) |
| Servidores PostgreSQL | `pg_lsclusters` (Debian/Ubuntu) | colunas Ver, Port, Status |
| Docker ativo | `systemctl is-active docker` | — |
| Acesso ao Docker | `docker info` com timeout 5 s: sucesso = acesso; "permission denied" = sem acesso | — |
| Grupo sudo | `os.getgroups()` contém o grupo `sudo` ou `admin` | — |
| Portas | `socket.connect_ex(('127.0.0.1', porta))` com timeout 0,3 s | — |

Ler o arquivo `release` do JDK em vez de rodar `java -version` evita abrir 9 JVMs na
máquina de exemplo e não depende do PATH.

**DD-4 — WildFly.**
- Busca: `$JBOSS_HOME`, `$WILDFLY_HOME`, `/opt/*` e `~` até 3 níveis, pulando pastas
  ocultas e `node_modules`. Uma pasta é WildFly se tiver `jboss-modules.jar` e
  `bin/standalone.sh`.
- Versão: ler `JBoss-Product-Release-Version` do manifesto em
  `modules/system/layers/base/org/jboss/as/product/main/`. Há dois formatos, ambos
  conferidos nesta máquina:
  - WildFly 26: `dir/META-INF/MANIFEST.MF` (arquivo solto).
  - WildFly 39: dentro de `wildfly-feature-pack-product-conf-*.jar` (lido com `zipfile`).
- Sem manifesto legível: versão `null` e aviso em `errors[]`.

**DD-5 — Contrato em `shared/scan.ts`.**

```ts
export const SCAN_SCHEMA_VERSION = 1;

export type ToolId = 'maven' | 'git' | 'docker' | 'dockerCompose' | 'psql' | 'sdkman';
export interface ToolInfo { version: string | null; path: string | null }

export interface JdkInfo { version: string; path: string; source: 'sdkman' | 'system'; active: boolean }
export interface WildflyInfo { version: string | null; name: string; path: string }
export interface PostgresCluster { version: string; port: number; online: boolean }

export interface ScanResult {
  schemaVersion: number;
  collectedAt: string;                      // ISO 8601
  os: { distro: string; version: string; idLike: string[]; arch: string; apt: boolean; sudoGroup: boolean };
  jdks: JdkInfo[];
  tools: Record<ToolId, ToolInfo>;
  wildflys: WildflyInfo[];
  postgres: PostgresCluster[];
  docker: { running: boolean | null; userHasAccess: boolean | null };
  ports: Record<'5432' | '8080' | '9990', boolean>;
  errors: { item: string; message: string }[];
}

export type ScanResponse =
  | { ok: true; data: ScanResult }
  | { ok: false; error: 'python-missing' | 'timeout' | 'invalid-output' | 'failed'; message: string };
```

**DD-6 — Execução e validação no main.** `services/scan.ts` usa `python.ts` da spec 07
(`execFile` sem shell, timeout 60 s) e valida o stdout com `isScanResult(value: unknown)`
em `electron/services/scanValidation.ts`. Mensagens por erro:

| Código | Mensagem |
|--------|----------|
| `python-missing` | "Python 3 não encontrado. Instale com `sudo apt install python3`." |
| `timeout` | "A varredura demorou mais de 60 s. Tente novamente." |
| `invalid-output` | "A varredura retornou dados inesperados." (detalhe no console do main) |
| `failed` | "A varredura falhou." + 1ª linha do stderr |

**DD-7 — Regra de avanço.** `WizardContext` ganha `scan: ScanResult | null`.

```ts
// src/stepRules.ts
const hasSdkman = (scan: ScanResult) => scan.tools.sdkman.path !== null;

varredura: (ctx) => ctx.scan !== null && hasSdkman(ctx.scan),
```

Trocar de projeto não invalida
a varredura (os fatos são da máquina).

## Tela (ScanReport)

Antes de varrer: texto curto e botão "Iniciar varredura". Durante: "Varrendo…" com o
botão desabilitado. Depois, grupos com ✓ (encontrado) e — (não encontrado):

| Grupo | Exemplo (máquina de desenvolvimento) |
|-------|--------------------------------------|
| Sistema | Linux Mint 22.1 (base Ubuntu) · x86_64 · apt ✓ · grupo sudo ✓ |
| Java | ✓ 17.0.18 Amazon (SDKMAN) **ativo** · 11.0.12 · 21.0.2 · 21.0.6 · 21 (sistema) · Oracle 21 (sistema) |
| Ferramentas | ✓ Maven 3.8.7 · ✓ Git 2.43.0 · ✓ Docker 29.1.3 · ✓ Compose v5.5.0 · ✓ psql 16.14 · ✓ SDKMAN 5.19.0 |
| WildFly | ✓ 26.1.3 · 26.1.3 (`-services`) · 33.0.2 · 35.0.1 · 36.0.1 · 39.0.1 (`-services`) |
| Serviços | PostgreSQL 16 online na porta 5433 · Docker ativo, acesso ✓ |
| Portas | 5432 livre · 8080 livre · 9990 livre |

Itens de `errors[]` aparecem no fim como avisos.

**Bloco "SDKMAN necessário" (DD-8, req. 9).** Aparece no topo do resultado quando
`tools.sdkman.path === null`. Os comandos ficam numa constante nomeada
(`SDKMAN_INSTALL_STEPS` em `src/prerequisites.ts`), não espalhados no JSX:

| # | Texto exibido | Comando (botão "Copiar") |
|---|---------------|--------------------------|
| 1 | Instale as dependências do instalador | `sudo apt install -y curl zip unzip` |
| 2 | Rode o instalador oficial do SDKMAN | `curl -s "https://get.sdkman.io" \| bash` |
| 3 | Carregue o SDKMAN no terminal atual | `source "$HOME/.sdkman/bin/sdkman-init.sh"` |
| 4 | Confira a instalação | `sdk version` |

Frase de motivo: "O DevSetup AI não instala o SDKMAN porque o instalador oficial é um
script baixado da internet, sem verificação de integridade. Rode os comandos no seu
terminal e clique em Varrer de novo."
O botão "Copiar" usa `navigator.clipboard.writeText` no renderer (não precisa de IPC).
O app nunca executa esses comandos.

Falha geral: mensagem do DD-6 com
`role="alert"` e botão "Tentar de novo". `ScanReport` é apresentação pura.

## Riscos

- **PATH diferente fora do terminal.** Aberto pelo menu do sistema, o app não carrega o
  `.bashrc` (SDKMAN). Mitigação: JDKs e SDKMAN são lidos por caminho, não pelo PATH;
  o JDK ativo pode sair `null` nesse caso, e a tela avisa.
- **Busca de WildFly na home** pode demorar em homes grandes. Limite de 3 níveis e pastas
  ignoradas; medir na máquina de desenvolvimento durante a T4.
- **`pg_lsclusters` só existe em Debian/Ubuntu.** Sem ele, `postgres` sai vazio e o
  aviso vai para `errors[]`. Postgres em container aparece só pela porta.

## Fora de escopo

IntelliJ (spec 07), ler o `pom.xml` (spec 03), instalar qualquer coisa (spec 04),
empacotamento do app, persistir a varredura entre execuções.
