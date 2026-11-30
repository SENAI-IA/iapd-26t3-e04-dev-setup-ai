# Requisitos — Planejamento com IA (orquestrador)

> **Estado:** ⬜ nada implementado. Existe apenas o step placeholder `plano` em
> `src/steps.ts`. Não há dependência de SDK de IA no `package.json`, nem tela de
> configurações, nem leitura de `pom.xml` (o main só verifica se o arquivo existe).

## Introdução

A IA recebe os fatos da máquina e os requisitos do projeto e devolve um **plano de
ações estruturado**. A IA decide, mas nunca executa.

## Requisitos

### Requisito 1 — Leitura dos requisitos do projeto

**História:** Como dev, quero que a IA entenda o que o projeto exige, para instalar as versões certas.

1. THE app SHALL ler `pom.xml` (versão do Java, dependências, packaging), `README*`, `.env.example`, `docker-compose*`, `standalone*.xml` e outros arquivos de configuração relevantes.
2. THE app SHALL extrair do `pom.xml` de forma determinística (sem IA) tudo o que for possível, como `maven.compiler.release` e `java.version`.
3. IF houver conflito entre README e `pom.xml`, THEN THE plano SHALL priorizar o `pom.xml` e registrar o conflito.
4. THE app SHALL limitar o tamanho do conteúdo enviado à IA e indicar o que foi truncado.

### Requisito 2 — Geração do plano

1. WHEN a varredura e a leitura do projeto terminarem, THE orquestrador SHALL enviar à IA os fatos, os requisitos e o catálogo de ações permitidas.
2. THE IA SHALL responder com JSON válido contra um schema fixo: lista ordenada de steps, cada um com `id`, `descrição`, `ação`, `comando`, `verificação esperada`, `risco` e `requerSudo`.
3. IF a resposta não for JSON válido, THEN THE orquestrador SHALL pedir correção à IA até 2 vezes e depois falhar com mensagem clara.
4. THE plano SHALL conter somente ações do catálogo permitido (instalar via apt, instalar via SDKMAN, criar `.env`, rodar build, etc.).
5. THE plano SHALL omitir steps para ferramentas já instaladas na versão correta.

### Requisito 3 — Multi-provedor

1. THE app SHALL suportar Claude e OpenAI por uma interface única de provedor.
2. THE dev SHALL poder escolher o provedor e informar a chave de API nas configurações.
3. THE chave de API SHALL ser armazenada de forma segura (ex.: `safeStorage` do Electron) e nunca exibida nem registrada em log.
4. IF o provedor falhar (rede, cota, chave inválida), THEN THE app SHALL exibir o motivo e permitir tentar novamente ou trocar de provedor.

### Requisito 4 — Aprovação e transparência

1. THE app SHALL exibir o plano completo ao dev antes de qualquer execução.
2. THE dev SHALL poder aprovar, recusar ou remover steps individuais do plano.
3. WHERE um step exigir `sudo`, THE app SHALL destacá-lo e explicar o motivo.
4. THE app SHALL registrar o plano gerado e a resposta bruta da IA em log local, sem credenciais.

### Requisito 5 — Privacidade

1. THE app SHALL enviar à IA apenas dados necessários (fatos da máquina e arquivos de configuração do projeto).
2. THE app SHALL remover ou mascarar valores sensíveis (senhas, tokens, chaves) de arquivos como `.env` antes do envio.
3. THE app SHALL informar ao dev, antes do primeiro envio, quais dados serão enviados ao provedor.
