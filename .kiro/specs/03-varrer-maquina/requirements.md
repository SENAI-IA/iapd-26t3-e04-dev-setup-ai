# Requisitos — Varrer máquina

> **Passo 3 do wizard.** Estado: ✅ implementado. Pendente: verificação manual na tela (task 5.1).
> Depende de: spec 02 (reaproveita `python.ts` e `test:scan`). Usado por: specs 04 e 06.

## Introdução

Scripts Python determinísticos levantam o que a máquina já tem e devolvem um JSON
estruturado. Esse JSON é a entrada factual do plano (passo 4). A varredura não instala
nada e não depende do projeto selecionado: os fatos são da máquina.

O IntelliJ não entra aqui: o passo 2 já verificou instalação, versão e MCP, e o plano
recebe os dois resultados separados. Cada fato vem de um único lugar.

## Papel da IA

A IA não participa deste passo. Ele existe justamente para que a IA receba fatos
conferidos em vez de adivinhar o que está instalado.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Quais JDKs, ferramentas, WildFly e serviços existem | ⚙️ Código | Leitura de arquivos e comandos de versão; resultado verificável e testável |
| Se o JSON está no formato esperado | ⚙️ Código | `isScanResult` no main, antes de mostrar ou enviar à IA |
| Instalar o SDKMAN quando falta | 👤 Dev | O app mostra os comandos; o dev roda no próprio terminal |
| Se o passo pode avançar | ⚙️ Código | Varredura concluída e SDKMAN presente |

## Requisitos

### Requisito 1 — JDKs

**História:** Como dev, quero ver todos os JDKs instalados e qual está ativo, para o plano não instalar um JDK que já existe.

#### Critérios de aceite

1. THE coletor SHALL listar os JDKs em `/usr/lib/jvm/*` e em `~/.sdkman/candidates/java/*`, com versão e caminho.
2. THE coletor SHALL eliminar duplicados que apontam para o mesmo diretório (symlinks como `default-java`).
3. THE coletor SHALL indicar o JDK ativo, isto é, o que responde por `java` no PATH.
4. IF nenhum JDK for encontrado, THEN THE coletor SHALL devolver lista vazia, sem falhar.

### Requisito 2 — Ferramentas de linha de comando

**História:** Como dev, quero saber quais ferramentas já tenho e em que versão, para o plano só instalar o que falta.

#### Critérios de aceite

1. THE coletor SHALL detectar presença, versão e caminho de Maven, Git, Docker, Docker Compose (plugin `docker compose`), cliente PostgreSQL (`psql`) e SDKMAN.
2. IF uma ferramenta não for encontrada, THEN THE coletor SHALL registrá-la com versão e caminho `null`, sem falhar a varredura.
3. THE coletor SHALL remover códigos de cor (ANSI) da saída antes de extrair a versão.

### Requisito 3 — WildFly

**História:** Como dev, quero que o app ache os WildFly que já baixei, para não baixar outro igual.

#### Critérios de aceite

1. THE coletor SHALL listar todas as instalações de WildFly encontradas, com versão, nome da pasta e caminho.
2. THE coletor SHALL ler a versão dos metadados do próprio WildFly, não do nome da pasta.
3. THE busca SHALL cobrir `$JBOSS_HOME`, `$WILDFLY_HOME`, `/opt` e a pasta do usuário até 3 níveis, sem iniciar o servidor.

### Requisito 4 — PostgreSQL e Docker em execução

**História:** Como dev, quero saber se o banco e o Docker estão rodando, para o plano não tentar iniciar o que já está no ar.

#### Critérios de aceite

1. THE coletor SHALL listar os servidores PostgreSQL locais com versão, porta e status (online/offline).
2. THE coletor SHALL informar se o serviço Docker está ativo e se o usuário tem acesso ao Docker sem `sudo`.
3. IF não for possível determinar um status, THEN THE coletor SHALL registrar `null` ("não deu para saber") em vez de falso.

### Requisito 5 — Sistema operacional e portas

**História:** Como dev, quero que o plano saiba qual Linux eu uso e quais portas estão ocupadas, para escolher comandos e evitar conflito.

#### Critérios de aceite

1. THE coletor SHALL informar distribuição, versão, família (`ID_LIKE`) e arquitetura.
2. THE coletor SHALL informar se `apt` está disponível e se o usuário pertence ao grupo `sudo`, sem executar `sudo`.
3. THE coletor SHALL informar se as portas 3306 (MySQL), 5432, 8080 e 9990 estão em uso.

### Requisito 6 — Contrato de saída

**História:** Como integrante do time, quero um JSON com formato fixo, para o main e a IA lerem sempre a mesma estrutura.

#### Critérios de aceite

1. THE coletor SHALL emitir um único JSON em stdout, com `schemaVersion`, `collectedAt` e os fatos.
2. THE coletor SHALL emitir diagnósticos apenas em stderr.
3. IF um coletor individual falhar, THEN THE varredura SHALL registrar o erro em `errors[]` e seguir com os demais.
4. THE JSON SHALL ser validado no main antes de ser usado pela interface ou enviado à IA.

### Requisito 7 — Segurança e testabilidade

**História:** Como dev, quero ter certeza de que a varredura só lê, para rodá-la sem medo na minha máquina.

#### Critérios de aceite

1. THE coletor SHALL ser somente leitura: não instala, não altera arquivos, não inicia serviços e não executa `sudo`.
2. THE coletor SHALL poder ser executado e testado isoladamente, sem IA e sem Electron.
3. IF `python3` não estiver disponível, THEN THE app SHALL avisar o dev e indicar como instalá-lo.
4. THE varredura SHALL terminar em até 60 s; IF estourar, THEN THE app SHALL mostrar erro e permitir tentar de novo.

### Requisito 8 — Tela e avanço

**História:** Como dev, quero ver o resultado agrupado e só seguir quando a varredura tiver dado certo.

#### Critérios de aceite

1. WHEN o dev clicar em "Iniciar varredura", THE app SHALL rodar a varredura; entrar no passo não dispara nada.
2. WHEN a varredura terminar, THE app SHALL exibir o resultado agrupado (sistema, Java, ferramentas, WildFly, serviços e portas) e trocar o botão para "Varrer de novo".
3. THE app SHALL liberar "Avançar" quando a varredura terminar com sucesso e o SDKMAN estiver instalado, mesmo que faltem outras ferramentas.
4. IF a varredura falhar por inteiro, THEN THE app SHALL manter "Avançar" bloqueado e exibir o motivo com "Tentar de novo".

### Requisito 9 — SDKMAN como pré-requisito

**História:** Como dev, quero saber exatamente o que rodar quando faltar o SDKMAN, porque o app não instala ferramentas a partir de script baixado da internet.

#### Critérios de aceite

1. IF a varredura não encontrar o SDKMAN, THEN THE app SHALL manter "Avançar" bloqueado e exibir o bloco "SDKMAN necessário" com os comandos, cada um com botão "Copiar".
2. THE bloco SHALL explicar em uma frase por que o app não instala o SDKMAN (o instalador oficial é um script baixado da internet, sem verificação de integridade).
3. THE app SHALL NOT executar esses comandos.
4. WHEN uma nova varredura encontrar o SDKMAN, THE app SHALL remover o bloco e liberar "Avançar".

## Fatos conferidos na máquina de desenvolvimento (07/12)

Servem de caso de teste real e motivaram critérios acima.

| Fato | Critério |
|------|----------|
| Linux Mint 22.1 com `ID_LIKE="ubuntu debian"`: não dá para checar só "é Ubuntu" | 5.1 |
| 4 JDKs no SDKMAN + 5 entradas em `/usr/lib/jvm`, várias são symlink para o mesmo JDK | 1.2 |
| `mvn -v` imprime códigos de cor | 2.3 |
| 6 WildFly em `~/dev/server/`, sem `version.txt`, um com sufixo `-services` | 3.2, 3.3 |
| PostgreSQL 16 rodando na porta 5433, não na 5432 | 4.1 |

## Fora de escopo

IntelliJ (spec 02), ler o `pom.xml` (spec 04), instalar qualquer coisa (spec 05),
persistir a varredura entre execuções.

## Decisões registradas

- 07/12: SDKMAN é pré-requisito; o app mostra os comandos e não os executa (req. 9).
- 07/12: trocar de projeto não invalida a varredura, porque os fatos são da máquina.
