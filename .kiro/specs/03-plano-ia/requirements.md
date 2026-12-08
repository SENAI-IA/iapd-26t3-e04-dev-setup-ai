# Requisitos — Planejamento com IA (passo 4 do wizard)

> **Estado:** ✅ implementado (07/12). Pendente: teste com chave real do Gemini e o sgn3 (T13).
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

O app junta três fontes de fatos (o projeto, a verificação do IntelliJ do passo 2 e a
varredura do passo 3), envia à IA e recebe um **plano de ações**. A IA escolhe ações de
um **catálogo fechado** e explica cada escolha. Ela não escreve comandos, não decide
se precisa de `sudo` e não executa nada: comando, verificação, risco e `sudo` vêm do
catálogo, no app. O dev revisa e aprova o plano antes do passo 5.

## Requisitos

### Requisito 1 — Leitura determinística do projeto

**História:** Como dev, quero que o app leia o que o projeto exige sem depender da IA, para o plano partir de fatos e não de palpites.

1. THE app SHALL extrair do `pom.xml` raiz, sem IA: `packaging`, módulos, versão do Java (`maven.compiler.release`, `maven.compiler.source`, `java.version`), versão do WildFly (`wildfly.version` ou plugin `wildfly-maven-plugin`), se há driver PostgreSQL e os plugins de build do pom raiz e dos módulos.
2. THE app SHALL resolver propriedades `${...}` definidas no próprio `pom.xml` (ex.: `<maven.compiler.release>${java.version}</maven.compiler.release>`).
3. THE app SHALL ler, quando existirem: `.sdkmanrc` (versões exatas de SDK), `.mvn/wrapper/maven-wrapper.properties` (versão do Maven do wrapper e presença de `mvnw`), nomes dos arquivos `compose.yml`/`docker-compose*.yml`, arquivos `standalone*.xml` e `README*`.
4. THE app SHALL ler do `.env.example` apenas os nomes das variáveis, com uma exceção: o valor de `DATABASE_URL`, sem usuário e senha embutidos, usado como sugestão no passo 5 e **nunca enviado à IA**. THE app SHALL NOT ler o `.env` real.
5. IF um arquivo não existir ou não puder ser lido, THEN THE app SHALL registrar a ausência e seguir.

### Requisito 2 — Provedor de IA

**História:** Como dev, quero usar um provedor de IA gratuito agora e poder trocar depois, sem reescrever o passo.

1. THE app SHALL usar o Google Gemini (tier gratuito) como provedor padrão e acessar qualquer provedor por uma interface única, de forma que trocar de serviço não altere o resto do passo.
2. THE dev SHALL poder escolher o provedor, o modelo e informar a chave de API no próprio passo 4.
3. THE chave SHALL ser armazenada criptografada pelo cofre do sistema (Electron `safeStorage`) e nunca exibida, enviada ao renderer ou registrada em log.
4. IF o sistema não tiver cofre seguro (backend `basic_text`), THEN THE app SHALL manter a chave só em memória durante a sessão e avisar o dev.
5. IF o provedor falhar (rede, chave inválida, cota, recusa, resposta cortada, tempo limite de 60 s), THEN THE app SHALL exibir o motivo em português e permitir tentar de novo ou trocar de provedor.

### Requisito 3 — Privacidade e consentimento

1. THE app SHALL enviar à IA somente: fatos do projeto (req. 1), resultado do passo 2 e resultado do passo 3.
2. THE app SHALL mascarar no README trechos com cara de segredo (senha, token, chave, usuário e senha em URL) antes do envio.
3. WHEN o dev for gerar o primeiro plano da sessão, THE app SHALL mostrar o que será enviado e ao qual provedor, e só enviar após confirmação.
   No Gemini gratuito, o aviso SHALL dizer que o Google pode usar o conteúdo enviado para melhorar seus modelos.
4. THE app SHALL permitir ver o conteúdo exato enviado ("Ver dados enviados").

### Requisito 4 — Geração do plano

1. WHEN o dev clicar em "Gerar plano", THE app SHALL enviar os fatos, as regras e o catálogo de ações à IA, pedindo resposta em JSON conforme schema fixo.
2. THE plano SHALL conter uma lista ordenada de passos, cada um com: tipo de ação do catálogo, parâmetros, título e justificativa citando o fato que motivou o passo.
3. THE plano SHALL conter a lista do que já está ok e foi omitido, com o motivo (ex.: "JDK 21 já instalado via SDKMAN").
4. THE plano SHALL conter avisos e conflitos encontrados (ex.: README pede Java 17 e o `pom.xml` pede 21).
5. IF houver conflito entre README e `pom.xml`/`.sdkmanrc`, THEN THE plano SHALL seguir o `pom.xml`/`.sdkmanrc` e registrar o conflito.
6. THE app SHALL validar a resposta: schema, tipo de ação no catálogo e parâmetros nas regras de cada ação.
7. IF a validação falhar, THEN THE app SHALL devolver os erros à IA e pedir correção até 2 vezes; depois, falhar com mensagem clara.
8. THE app SHALL calcular localmente, a partir do catálogo, o comando, a verificação, o risco e a necessidade de `sudo` de cada passo. Esses campos não vêm da IA.

### Requisito 5 — Revisão e aprovação

1. THE app SHALL exibir o plano completo: passos em ordem, justificativa, risco, selo de `sudo`, itens já ok e avisos.
2. THE dev SHALL poder desmarcar passos individuais.
   WHEN um passo desmarcado for necessário a outro, THE app SHALL avisar no passo afetado, sem impedir a aprovação.
3. WHERE um passo exigir `sudo`, THE app SHALL destacá-lo e dizer por quê.
4. THE dev SHALL poder "Aprovar plano" ou "Gerar de novo".
5. IF a IA concluir que nada precisa ser feito, THEN THE app SHALL mostrar "Ambiente já atende o projeto" e permitir aprovar o plano vazio.

### Requisito 6 — Avanço e registro

1. THE app SHALL liberar "Avançar" somente com plano aprovado.
2. IF o dev voltar e mudar projeto, IntelliJ ou varredura, THEN THE app SHALL invalidar o plano aprovado.
3. THE app SHALL gravar em log local o plano validado e a resposta bruta da IA, sem a chave de API.

## Decisões registradas (07/12)

- Provedor padrão: Google Gemini (tier gratuito), atrás de interface trocável.
- IntelliJ Ultimate obrigatório (spec 07).
- SDKMAN é pré-requisito (spec 02, req. 9): o plano pode sempre usar `sdkman.*`.
- JDK do projeto no IntelliJ: instrução manual no MVP (design DD-13).
- WildFly baixado vai para `~/dev/server/wildfly-<versão>`, com checksum (DD-14).
- O app não cria banco: usa o endereço padrão do projeto e pede usuário e senha no passo 5 (DD-15).
- Desmarcar passo do qual outro depende gera aviso, não bloqueio (DD-16).
- Ações `ide.*` são aprovadas aqui e executadas no passo 5; a spec 05 só roda e valida.

## Pendências

- [x] Endereço padrão do banco: valor de `DATABASE_URL` do `.env.example` (DD-15, 07/12).
- Run config Maven com `goal` e `module`; versões do SDKMAN conferidas na lista real (DD-6, DD-18, 07/12).
- [x] Ferramenta de teste em TypeScript: **sem testes automatizados por enquanto** (07/12).
  O validador e o catálogo são conferidos manualmente na T13. Reavaliar depois do MVP.

## Fatos conferidos em projeto real (sgn3, 07/12)

| Fato | Requisito |
|------|-----------|
| `packaging` `pom` com 5 módulos; versões ficam no pom raiz | 1.1 |
| `<maven.compiler.release>${java.version}</maven.compiler.release>` com `java.version=21` | 1.2 |
| `.sdkmanrc` com `java=21.0.10-tem` (versão exata) | 1.3 |
| `mvnw` + wrapper com Maven 3.9.14: Maven instalado não é obrigatório | 1.3 |
| `wildfly.version=39.0.1.Final` no pom | 1.1 |
| Arquivo `compose.yml`, não `docker-compose.yml` | 1.3 |
| `.env.example` com `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | 1.4 |
| `Readme.md` com 203 linhas | 3.2 |
