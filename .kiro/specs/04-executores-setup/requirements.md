# Requisitos — Executores de setup (instalação e configuração)

> **Estado:** ⬜ nada implementado. Existe apenas o step placeholder `instalacao` em
> `src/steps.ts`. Não há executor, IPC de execução, área de log nem tratamento de `sudo`.

## Introdução

Executam, passo a passo, o plano aprovado. Scripts Bash/apt/SDKMAN com contrato
fixo: cada step é idempotente, verificável e reporta resultado estruturado.

## Requisitos

### Requisito 1 — Execução do plano

**História:** Como dev, quero que o app aplique o plano sozinho, mas me mostre tudo o que faz.

1. WHEN o dev aprovar o plano, THE executor SHALL rodar os steps na ordem, um por vez.
2. THE executor SHALL aceitar somente ações do catálogo permitido e recusar comandos fora dele.
3. THE executor SHALL rodar os comandos sem shell interpolado com texto vindo da IA (argumentos passados como lista, valores validados).
4. WHILE um step estiver em execução, THE app SHALL exibir seu status e a saída em tempo real.

### Requisito 2 — Idempotência e verificação

1. THE step SHALL poder ser executado mais de uma vez sem efeito colateral indesejado.
2. WHEN um step terminar, THE executor SHALL rodar a verificação esperada (ex.: `java -version`) antes de marcá-lo como concluído.
3. IF a verificação falhar, THEN THE step SHALL ser marcado como falho, mesmo que o comando tenha retornado sucesso.

### Requisito 3 — Falha e tentativas

1. IF um step falhar, THEN THE executor SHALL capturar código de saída, stdout e stderr e interromper o fluxo naquele ponto.
2. THE app SHALL permitir reexecutar apenas o step falho, sem repetir os anteriores.
3. THE app SHALL respeitar o teto de tentativas configurado (MVP: 1 correção automática) e, ao estourar, parar e exibir o que foi tentado, o erro e o passo manual sugerido.

### Requisito 4 — Privilégios

1. WHERE um step exigir `sudo`, THE app SHALL solicitar a senha por diálogo próprio, usá-la só naquela execução e não persisti-la.
2. THE app SHALL NOT registrar a senha em log, na tela nem em arquivo.
3. THE app SHALL preferir instalações sem privilégio (SDKMAN, diretório do usuário) quando houver alternativa.

### Requisito 5 — Credenciais e `.env`

1. WHEN o projeto exigir credenciais, THE app SHALL pedir os valores ao dev em formulário próprio.
2. THE app SHALL gravar as credenciais apenas no `.env` ou run config do projeto.
3. THE app SHALL garantir que `.env` esteja no `.gitignore` do projeto, adicionando-o se faltar (com aviso ao dev).
4. THE app SHALL mascarar credenciais em qualquer log ou tela.

### Requisito 6 — Log de auditoria

1. THE app SHALL gravar log local de cada ação (horário, step, comando, resultado), sem dados sensíveis.
2. THE dev SHALL poder exportar o log para anexar a um chamado.

### Requisito 7 — Segurança de execução

1. THE executor SHALL operar somente dentro da pasta do projeto e dos diretórios de ferramentas previstos.
2. IF um step for classificado como alto risco (ex.: remover arquivos, alterar serviços), THEN THE app SHALL exigir confirmação explícita do dev.
