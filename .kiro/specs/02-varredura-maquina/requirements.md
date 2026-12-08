# Requisitos — Varredura da máquina (passo 3 do wizard)

> **Estado:** ✅ implementado (07/12). Coletores conferidos nesta máquina; falta o teste manual na tela (T14).
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

Scripts Python determinísticos, sem IA, que levantam o que a máquina já tem e devolvem
um JSON estruturado. É a entrada factual do plano (passo 4). A varredura **não instala
nada** e não depende do projeto selecionado: os fatos são da máquina.

O IntelliJ **não** entra aqui: o passo 2 (spec 07) já verificou instalação, versão e MCP,
e o plano recebe os dois resultados separados. Cada fato vem de um único lugar.

## Requisitos

### Requisito 1 — JDKs

**História:** Como dev, quero ver todos os JDKs instalados e qual está ativo, para o plano não instalar um JDK que já existe.

1. THE coletor SHALL listar os JDKs em `/usr/lib/jvm/*` e em `~/.sdkman/candidates/java/*`, com versão e caminho.
2. THE coletor SHALL eliminar duplicados que apontam para o mesmo diretório (symlinks como `default-java`).
3. THE coletor SHALL indicar o JDK ativo, isto é, o que responde por `java` no PATH.
4. IF nenhum JDK for encontrado, THEN THE coletor SHALL devolver lista vazia, sem falhar.

### Requisito 2 — Ferramentas de linha de comando

1. THE coletor SHALL detectar presença, versão e caminho de: Maven, Git, Docker, Docker Compose (plugin `docker compose`), cliente PostgreSQL (`psql`) e SDKMAN.
2. IF uma ferramenta não for encontrada, THEN THE coletor SHALL registrá-la com versão e caminho `null`, sem falhar a varredura.
3. THE coletor SHALL remover códigos de cor (ANSI) da saída antes de extrair a versão.

### Requisito 3 — WildFly

1. THE coletor SHALL listar todas as instalações de WildFly encontradas, com versão, nome da pasta e caminho.
2. THE coletor SHALL ler a versão dos metadados do próprio WildFly, não do nome da pasta (nomes como `wildfly-39.0.1.Final-services` são comuns).
3. THE busca SHALL cobrir `$JBOSS_HOME`, `$WILDFLY_HOME`, `/opt` e a pasta do usuário até 3 níveis (ex.: `~/dev/server/wildfly-*`), sem iniciar o servidor.

### Requisito 4 — PostgreSQL e Docker em execução

1. THE coletor SHALL listar os servidores PostgreSQL locais com versão, porta e status (online/offline).
2. THE coletor SHALL informar se o serviço Docker está ativo e se o usuário atual tem acesso ao Docker sem `sudo`.
3. IF não for possível determinar um status, THEN THE coletor SHALL registrar `null` ("não deu para saber") em vez de falso.

### Requisito 5 — Sistema operacional e portas

1. THE coletor SHALL informar distribuição, versão, família (`ID_LIKE`, ex.: `ubuntu debian`) e arquitetura.
2. THE coletor SHALL informar se `apt` está disponível e se o usuário pertence ao grupo `sudo`, sem executar `sudo`.
3. THE coletor SHALL informar se as portas 5432, 8080 e 9990 estão em uso.

### Requisito 6 — Contrato de saída

1. THE coletor SHALL emitir um único JSON em stdout, com `schemaVersion`, `collectedAt` e os fatos.
2. THE coletor SHALL emitir diagnósticos apenas em stderr.
3. IF um coletor individual falhar, THEN THE varredura SHALL registrar o erro daquele item em `errors[]` e seguir com os demais.
4. THE JSON SHALL ser validado no main antes de ser usado pela interface ou enviado à IA.

### Requisito 7 — Segurança e testabilidade

1. THE coletor SHALL ser somente leitura: não instala, não altera arquivos, não inicia serviços e não executa `sudo`.
2. THE coletor SHALL poder ser executado e testado isoladamente, sem IA e sem Electron.
3. IF `python3` não estiver disponível, THEN THE app SHALL avisar o dev e indicar como instalá-lo.
4. THE varredura SHALL terminar em até 60 s; estourou, o app mostra erro e permite tentar de novo.

### Requisito 8 — Tela e avanço

1. WHEN o dev clicar em "Iniciar varredura", THE app SHALL rodar a varredura. Entrar no passo não dispara nada.
2. WHEN a varredura terminar, THE app SHALL exibir o resultado agrupado (sistema, Java, ferramentas, WildFly, serviços e portas) e trocar o botão para "Varrer de novo".
3. THE app SHALL liberar "Avançar" quando a varredura terminar com sucesso **e o SDKMAN estiver instalado**, mesmo que faltem outras ferramentas. Instalar o que falta é papel dos passos 4 e 5.
4. IF a varredura falhar por inteiro, THEN THE app SHALL manter "Avançar" bloqueado e exibir o motivo com "Tentar de novo".

### Requisito 9 — SDKMAN como pré-requisito

**História:** Como dev, quero saber exatamente o que rodar quando faltar o SDKMAN, porque o app não instala ferramentas a partir de script baixado da internet.

1. IF a varredura não encontrar o SDKMAN, THEN THE app SHALL manter "Avançar" bloqueado e exibir o bloco "SDKMAN necessário" com os comandos a rodar no terminal, cada um com botão "Copiar".
2. THE bloco SHALL explicar em uma frase por que o app não instala o SDKMAN sozinho (o instalador oficial é um script baixado da internet, sem verificação de integridade).
3. THE app SHALL NOT executar esses comandos; o dev os roda no próprio terminal e clica em "Varrer de novo".
4. WHEN a nova varredura encontrar o SDKMAN, THE app SHALL remover o bloco e liberar "Avançar".

## Fatos conferidos na máquina de desenvolvimento (07/12)

Servem de caso de teste real e motivaram requisitos acima:

| Fato | Requisito |
|------|-----------|
| Linux Mint 22.1 com `ID_LIKE="ubuntu debian"`: não dá para checar só "é Ubuntu" | 5.1 |
| 4 JDKs no SDKMAN + 5 entradas em `/usr/lib/jvm`, várias são symlink para o mesmo JDK | 1.2 |
| `mvn -v` imprime códigos de cor | 2.3 |
| 6 WildFly em `~/dev/server/`, sem `version.txt`, um deles com sufixo `-services` | 3.2, 3.3 |
| PostgreSQL 16 rodando na porta **5433**, não na 5432 | 4.1 |
