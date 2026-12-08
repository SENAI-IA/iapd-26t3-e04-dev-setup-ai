# Requisitos — Instalar e configurar (passo 5 do wizard)

> **Estado:** ✅ implementado (07/12). Pendente: janela do `pkexec` no Cinnamon (T3) e teste manual com o sgn3 (T14).
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

Executa, um passo por vez, o plano aprovado no passo 4 (spec 03). Cada passo é uma ação
do catálogo (`shared/catalog.ts`): o comando sai do catálogo e dos parâmetros já
validados, nunca de texto livre da IA. Antes de rodar, o app confere se o passo já está
satisfeito; depois de rodar, confere se deu certo. O dev vê tudo em tempo real.

## Requisitos

### Requisito 1 — Execução do plano

**História:** Como dev, quero que o app aplique o plano sozinho, mas me mostre tudo o que faz.

1. WHEN o dev clicar em "Iniciar instalação", THE executor SHALL rodar os passos marcados do plano, na ordem, um por vez.
2. THE executor SHALL aceitar somente ações do catálogo e recusar qualquer outra.
3. THE executor SHALL montar o comando a partir do catálogo e dos parâmetros validados, passando argumentos como lista, sem shell interpolado com texto vindo da IA.
4. WHILE um passo estiver em execução, THE app SHALL exibir o status de cada passo (aguardando, verificando, executando, ok, já estava ok, falhou, aguardando o dev) e a saída do passo atual em tempo real.
5. THE dev SHALL poder cancelar o passo em execução; o processo é encerrado e o passo fica como falho.

### Requisito 2 — Idempotência e verificação

1. BEFORE executar um passo, THE executor SHALL rodar a verificação do catálogo; IF ela já passar, THEN o passo SHALL ser marcado "já estava ok" e não executado.
2. WHEN um passo terminar, THE executor SHALL rodar a verificação antes de marcá-lo como ok.
3. IF a verificação falhar, THEN THE passo SHALL ser marcado como falho, mesmo que o comando tenha retornado sucesso.

### Requisito 3 — Falha

1. IF um passo falhar, THEN THE executor SHALL guardar código de saída, stdout e stderr e parar o fluxo naquele passo.
2. THE app SHALL mostrar o erro (últimas linhas da saída) e oferecer "Reexecutar este passo" e "Pular este passo".
3. THE app SHALL retomar do passo seguinte ao reexecutado com sucesso, sem repetir os anteriores.
4. THE passo 5 SHALL NOT pedir correção à IA no MVP; a correção automática (1 tentativa) fica no passo 7 (spec 05).

### Requisito 4 — Privilégios

1. WHERE um passo exigir `sudo`, THE app SHALL pedir a senha pela janela de autenticação do próprio sistema (`pkexec`), de forma que o app nunca veja nem guarde a senha.
2. THE app SHALL avisar antes de cada passo com `sudo` qual comando será executado.
3. IF a autenticação for cancelada ou recusada, THEN THE passo SHALL ser marcado como falho, com a mensagem "Autenticação cancelada".
4. THE app SHALL preferir instalações sem privilégio (SDKMAN, pasta do usuário) quando a ação permitir.

### Requisito 5 — Credenciais e `.env`

1. WHEN o plano tiver `env.createFromExample`, THE app SHALL mostrar um formulário com as chaves do `.env.example` incluídas no plano.
2. THE app SHALL preencher `DATABASE_URL` com o valor do `.env.example` do projeto (sem usuário e senha embutidos), editável pelo dev; sem valor, o campo começa vazio (spec 03, DD-15).
3. THE campos com nome de segredo (`PASSWORD`, `SECRET`, `TOKEN`, `KEY`) SHALL ser do tipo senha.
4. THE app SHALL gravar os valores somente no `.env` da raiz do projeto, com permissão `600`.
5. IF o `.env` já existir, THEN THE app SHALL manter os valores existentes e acrescentar só as chaves que faltam.
6. THE app SHALL garantir que `.env` esteja no `.gitignore` do projeto, acrescentando a linha se faltar e avisando o dev.
7. THE app SHALL mascarar os valores informados em qualquer saída exibida ou registrada em log.

### Requisito 6 — Ações manuais e no IntelliJ

1. WHEN o passo for `manual` ou `ide.setProjectJdk`, THE app SHALL exibir a instrução e esperar o dev clicar em "Feito".
2. WHEN o passo for `ide.createRunConfig`, THE app SHALL criar a run configuration pelo MCP do IntelliJ, de modo que ela apareça na IDE sem reabrir o projeto.
3. IF o MCP não responder, THEN THE app SHALL pausar o passo e pedir para reabrir o IntelliJ, com "Tentar de novo".

### Requisito 7 — Log de auditoria

1. THE app SHALL gravar log local de cada passo (horário, ação, parâmetros, comando, código de saída, resultado da verificação), com credenciais mascaradas.
2. THE dev SHALL poder abrir a pasta do log para anexar a um chamado.

### Requisito 8 — Escopo de escrita

1. THE executor SHALL escrever somente na pasta do projeto, em `~/dev/server/` (WildFly), em `~/.sdkman/` (via SDKMAN) e na pasta temporária do sistema; instalações via `apt` ficam a cargo do sistema.

### Requisito 9 — Avanço

1. THE app SHALL liberar "Avançar" quando todos os passos marcados estiverem ok, já estavam ok ou foram pulados pelo dev.
2. WHILE houver passo falho não pulado ou passo em execução, THE app SHALL manter "Avançar" bloqueado.
3. IF o plano aprovado mudar (dev voltou ao passo 4), THEN THE app SHALL descartar o progresso da execução.
