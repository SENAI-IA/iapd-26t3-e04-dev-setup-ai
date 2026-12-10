# Requisitos — Planejar com IA

> **Passo 4 do wizard.** Estado: ✅ implementado. Pendente: teste com chave real do Gemini e o sgn3 (task 7.1).
> Depende de: specs 01, 02 e 03. Usado por: specs 05 e 06.

## Introdução

O app junta três fontes de fatos (o projeto, a verificação do IntelliJ do passo 2 e a
varredura do passo 3), envia à IA e recebe um plano de ações. A IA escolhe ações de um
**catálogo fechado** e explica cada escolha. Ela não escreve comandos, não decide se
precisa de `sudo` e não executa nada: comando, verificação, risco e `sudo` vêm do
catálogo, no app. O dev revisa e aprova o plano antes do passo 5.

Este é o passo central da apresentação: é onde a IA entra, e onde fica mais claro o
limite do que ela pode fazer.

## Papel da IA

Regra do passo: **a IA escolhe, o catálogo define, o validador confere, o dev aprova.**

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| O que o projeto exige (Java, WildFly, Postgres, plugins) | ⚙️ Código | `project_reader.py` lê `pom.xml`, `.sdkmanrc` e wrapper; é fato, não interpretação |
| Quais ações resolvem a diferença entre projeto e máquina | 🧠 IA | Cada projeto legado guarda os requisitos num lugar diferente; um script fixo não cobre todos |
| Justificativa de cada ação e conflitos (README × `pom.xml`) | 🧠 IA | Ler README e cruzar fontes é tarefa de linguagem |
| Se a resposta da IA é aceitável | ⚙️ Código | `planValidation.ts`: schema, catálogo, regra de cada parâmetro, versões reais do SDKMAN |
| Comando, verificação, risco e `sudo` de cada passo | ⚙️ Código | Vêm de `shared/catalog.ts`; o schema da IA nem tem esses campos |
| Corrigir resposta inválida | 🧠 IA + ⚙️ Código | O código devolve os erros e a IA tenta de novo, até 2 vezes |
| Enviar os dados ao provedor | 👤 Dev | Consentimento na primeira geração da sessão, com os dados exatos |
| Quais passos entram no plano | 👤 Dev | Pode desmarcar passos e precisa clicar em "Aprovar plano" |

O que a IA **nunca** recebe: a chave de API, o `.env` real, valores do `.env.example`
e o endereço do banco.

## Requisitos

### Requisito 1 — Leitura determinística do projeto

**História:** Como dev, quero que o app leia o que o projeto exige sem depender da IA, para o plano partir de fatos e não de palpites.

#### Critérios de aceite

1. THE app SHALL extrair do `pom.xml` raiz, sem IA: `packaging`, módulos, versão do Java (`maven.compiler.release`, `maven.compiler.source`, `java.version`), versão do WildFly (`wildfly.version` ou `wildfly-maven-plugin`), se há driver PostgreSQL e os plugins de build do pom raiz e dos módulos.
2. THE app SHALL resolver propriedades `${...}` definidas no próprio `pom.xml`.
3. THE app SHALL ler, quando existirem: `.sdkmanrc`, `.mvn/wrapper/maven-wrapper.properties` (e a presença de `mvnw`), nomes de `compose.yml`/`docker-compose*.yml`, arquivos `standalone*.xml` e `README*`.
4. THE app SHALL ler do `.env.example` apenas os nomes das variáveis, com uma exceção: o valor de `DATABASE_URL`, sem usuário e senha embutidos, usado como sugestão no passo 5 e nunca enviado à IA. THE app SHALL NOT ler o `.env` real.
5. IF um arquivo não existir ou não puder ser lido, THEN THE app SHALL registrar a ausência e seguir.

### Requisito 2 — Provedor de IA

**História:** Como dev, quero usar um provedor de IA gratuito agora e poder trocar depois, sem reescrever o passo.

#### Critérios de aceite

1. THE app SHALL usar o Google Gemini (tier gratuito) como provedor padrão e acessar qualquer provedor por uma interface única.
2. THE dev SHALL poder escolher entre Google Gemini, OpenAI e Anthropic Claude na lista de provedores do passo 4.
3. THE dev SHALL poder escolher o modelo e informar a chave de API de cada provedor no próprio passo 4.
4. THE chave SHALL ser armazenada criptografada pelo cofre do sistema (Electron `safeStorage`) e nunca exibida, enviada ao renderer ou registrada em log.
5. IF o sistema não tiver cofre seguro (backend `basic_text`), THEN THE app SHALL manter a chave só em memória durante a sessão e avisar o dev.
6. IF o provedor falhar (rede, chave inválida, cota, recusa, resposta cortada, tempo limite de 60 s), THEN THE app SHALL exibir o motivo em português e permitir tentar de novo ou trocar de provedor.

### Requisito 3 — Privacidade e consentimento

**História:** Como dev, quero saber exatamente o que sai da minha máquina, para decidir se aceito enviar.

#### Critérios de aceite

1. THE app SHALL enviar à IA somente os fatos do projeto (req. 1), o resultado do passo 2 e o resultado do passo 3.
2. THE app SHALL mascarar no README trechos com cara de segredo (senha, token, chave, usuário e senha em URL) antes do envio.
3. WHEN o dev for gerar o primeiro plano da sessão, THE app SHALL mostrar o que será enviado e a qual provedor, e só enviar após confirmação. No Gemini gratuito, o aviso SHALL dizer que o Google pode usar o conteúdo para melhorar seus modelos.
4. THE app SHALL permitir ver o conteúdo exato enviado ("Ver dados enviados").

### Requisito 4 — Geração do plano

**História:** Como dev, quero um plano em que cada passo diga por que existe, para eu entender antes de aprovar.

#### Critérios de aceite

1. WHEN o dev clicar em "Gerar plano", THE app SHALL enviar os fatos, as regras e o catálogo à IA, pedindo resposta em JSON conforme schema fixo.
2. THE plano SHALL conter uma lista ordenada de passos, cada um com ação do catálogo, parâmetros, título e justificativa citando o fato que motivou o passo.
3. THE plano SHALL conter a lista do que já está ok e foi omitido, com o motivo.
4. THE plano SHALL conter avisos e conflitos encontrados (ex.: README pede Java 17 e o `pom.xml` pede 21).
5. IF houver conflito entre README e `pom.xml`/`.sdkmanrc`, THEN THE plano SHALL seguir o `pom.xml`/`.sdkmanrc` e registrar o conflito.
6. THE app SHALL validar a resposta: schema, ação no catálogo e parâmetros nas regras de cada ação.
7. IF a validação falhar, THEN THE app SHALL devolver os erros à IA e pedir correção até 2 vezes; depois, falhar com mensagem clara.
8. THE app SHALL calcular localmente, a partir do catálogo, o comando, a verificação, o risco e a necessidade de `sudo` de cada passo.

### Requisito 5 — Revisão e aprovação

**História:** Como dev, quero revisar e ajustar o plano antes de qualquer coisa rodar, porque sou eu que respondo pela minha máquina.

#### Critérios de aceite

1. THE app SHALL exibir o plano completo: passos em ordem, justificativa, risco, selo de `sudo`, itens já ok e avisos.
2. THE dev SHALL poder desmarcar passos. WHEN um passo desmarcado for necessário a outro, THE app SHALL avisar no passo afetado, sem impedir a aprovação.
3. WHERE um passo exigir `sudo`, THE app SHALL destacá-lo e dizer por quê.
4. THE dev SHALL poder "Aprovar plano" ou "Gerar de novo".
5. IF a IA concluir que nada precisa ser feito, THEN THE app SHALL mostrar "Ambiente já atende o projeto" e permitir aprovar o plano vazio.

### Requisito 6 — Avanço e registro

**História:** Como dev, quero que um plano antigo não seja executado por engano, e quero um registro do que a IA respondeu.

#### Critérios de aceite

1. THE app SHALL liberar "Avançar" somente com plano aprovado.
2. IF o dev voltar e mudar projeto, IntelliJ ou varredura, THEN THE app SHALL invalidar o plano aprovado.
3. THE app SHALL gravar em log local o plano validado e a resposta bruta da IA, sem a chave de API.

## Fatos conferidos em projeto real (sgn3, 07/12)

| Fato | Critério |
|------|----------|
| `packaging` `pom` com 5 módulos; versões ficam no pom raiz | 1.1 |
| `<maven.compiler.release>${java.version}</maven.compiler.release>` com `java.version=21` | 1.2 |
| `.sdkmanrc` com `java=21.0.10-tem` (versão exata) | 1.3 |
| `mvnw` + wrapper com Maven 3.9.14: Maven instalado não é obrigatório | 1.3 |
| `wildfly.version=39.0.1.Final` no pom | 1.1 |
| Arquivo `compose.yml`, não `docker-compose.yml` | 1.3 |
| `.env.example` com `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | 1.4 |
| `Readme.md` com 203 linhas | 3.2 |

## Fora de escopo

Executar o plano (spec 05), chamar o MCP (specs 05 e 06), histórico de planos entre
sessões, outros provedores além de Gemini, OpenAI e Claude.

## Decisões registradas

- 07/12: provedor padrão Google Gemini (tier gratuito), atrás de interface trocável.
- 09/12: Anthropic Claude entra na lista de provedores, com adaptador próprio para a Messages API (DD-19). O Gemini continua padrão.
- 07/12: IntelliJ Ultimate obrigatório (spec 02).
- 07/12: SDKMAN é pré-requisito (spec 03, req. 9); o plano pode sempre usar `sdkman.*`.
- 07/12: JDK do projeto no IntelliJ é instrução manual no MVP (DD-13).
- 07/12: WildFly baixado vai para `~/dev/server/wildfly-<versão>`, com checksum (DD-14).
- 07/12: o app não cria banco; usa o `DATABASE_URL` do `.env.example` e pede usuário e senha no passo 5 (DD-15).
- 07/12: desmarcar passo do qual outro depende gera aviso, não bloqueio (DD-16).
- 07/12: ações `ide.*` são aprovadas aqui e executadas no passo 5; a spec 06 só roda e valida.
- 07/12: sem testes automatizados em TypeScript por enquanto; validador e catálogo são conferidos manualmente.
