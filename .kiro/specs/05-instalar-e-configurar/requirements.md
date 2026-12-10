# Requisitos — Instalar e configurar

> **Passo 5 do wizard.** Estado: ✅ implementado. Pendente: janela do `pkexec` no Cinnamon
> (task 1.3) e verificação manual com o sgn3 (task 6.1).
> Depende de: specs 02 (`mcpUrl`) e 04 (plano aprovado e catálogo). Usado por: spec 06.

## Introdução

Executa, um passo por vez, o plano aprovado no passo 4. Cada passo é uma ação do catálogo
(`shared/catalog.ts`): o comando sai do catálogo e dos parâmetros já validados, nunca de
texto livre da IA. Antes de rodar, o app confere se o passo já está satisfeito; depois de
rodar, confere se deu certo. O dev vê tudo em tempo real.

## Papel da IA

A execução é toda determinística. A IA só volta a aparecer quando o mesmo passo falha
3 vezes, e mesmo assim apenas propõe passos do catálogo para o dev aprovar.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Qual comando roda | ⚙️ Código | Montado a partir do catálogo e dos parâmetros validados, sem shell |
| Se o passo já estava ok e se deu certo | ⚙️ Código | Verificação do catálogo antes e depois; código de saída sozinho não basta |
| Senha de `sudo` | 👤 Dev | Digitada na janela do sistema (`pkexec`); o app nunca vê a senha |
| Valores do `.env` | 👤 Dev | Digitados no formulário; nunca vão para a IA nem para o log |
| Ações manuais e JDK na IDE | 👤 Dev | O app mostra a instrução e espera "Feito" |
| Reexecutar, pular ou cancelar | 👤 Dev | Botões na tela |
| Diagnóstico de passo que falhou 3 vezes | 🧠 IA | Ler a saída de erro e sugerir a causa (certificado, mirror, permissão) |
| Se a correção sugerida é aceitável | ⚙️ Código | Mesmo catálogo e mesmo validador do passo 4 |
| Aplicar a correção | 👤 Dev | Revisa o diagnóstico e decide |

## Requisitos

### Requisito 1 — Execução do plano

**História:** Como dev, quero que o app aplique o plano sozinho, mas me mostre tudo o que faz.

#### Critérios de aceite

1. WHEN o dev clicar em "Iniciar instalação", THE executor SHALL rodar os passos marcados, na ordem, um por vez.
2. THE executor SHALL aceitar somente ações do catálogo e recusar qualquer outra.
3. THE executor SHALL montar o comando a partir do catálogo e dos parâmetros validados, passando argumentos como lista, sem shell interpolado com texto vindo da IA.
4. WHILE um passo estiver em execução, THE app SHALL exibir o status de cada passo (aguardando, verificando, executando, ok, já estava ok, falhou, aguardando o dev) e a saída do passo atual em tempo real.
5. THE dev SHALL poder cancelar o passo em execução; o processo é encerrado e o passo fica como falho.

### Requisito 2 — Idempotência e verificação

**História:** Como dev, quero poder rodar a instalação de novo sem estragar o que já funciona.

#### Critérios de aceite

1. BEFORE executar um passo, THE executor SHALL rodar a verificação do catálogo; IF ela já passar, THEN o passo SHALL ser marcado "já estava ok" e não executado.
2. WHEN um passo terminar, THE executor SHALL rodar a verificação antes de marcá-lo como ok.
3. IF a verificação falhar, THEN THE passo SHALL ser marcado como falho, mesmo que o comando tenha retornado sucesso.

### Requisito 3 — Falha

**História:** Como dev, quero ver o erro e decidir o que fazer, em vez de o app seguir com o ambiente quebrado.

#### Critérios de aceite

1. IF um passo falhar, THEN THE executor SHALL guardar código de saída, stdout e stderr e parar o fluxo naquele passo.
2. THE app SHALL mostrar o erro (últimas linhas da saída) e oferecer "Reexecutar este passo" e "Pular este passo".
3. THE app SHALL retomar do passo seguinte ao reexecutado com sucesso, sem repetir os anteriores.
4. WHEN o mesmo passo falhar 3 vezes seguidas, THE app SHALL oferecer "Diagnosticar com IA", com no máximo 2 diagnósticos por passo (design DD-11).

### Requisito 4 — Privilégios

**História:** Como dev, quero digitar minha senha só na janela do sistema, para o app nunca ter acesso a ela.

#### Critérios de aceite

1. WHERE um passo exigir `sudo`, THE app SHALL pedir a senha pela janela de autenticação do sistema (`pkexec`).
2. THE app SHALL avisar antes de cada passo com `sudo` qual comando será executado.
3. IF a autenticação for cancelada ou recusada, THEN THE passo SHALL ser marcado como falho, com a mensagem "Autenticação cancelada".
4. THE app SHALL preferir instalações sem privilégio (SDKMAN, pasta do usuário) quando a ação permitir.

### Requisito 5 — Credenciais e `.env`

**História:** Como dev, quero informar as credenciais do banco uma vez, num lugar só meu, sem que elas vazem para o git ou para a IA.

#### Critérios de aceite

1. WHEN o plano tiver `env.createFromExample`, THE app SHALL mostrar um formulário com as chaves do `.env.example` incluídas no plano.
2. THE app SHALL preencher `DATABASE_URL` com o valor do `.env.example` (sem usuário e senha embutidos), editável; sem valor, o campo começa vazio.
3. THE campos com nome de segredo (`PASSWORD`, `SECRET`, `TOKEN`, `KEY`) SHALL ser do tipo senha.
4. THE app SHALL gravar os valores somente no `.env` da raiz do projeto, com permissão `600`.
5. IF o `.env` já existir, THEN THE app SHALL manter os valores existentes e acrescentar só as chaves que faltam.
6. THE app SHALL garantir que `.env` esteja no `.gitignore`, acrescentando a linha se faltar e avisando o dev.
7. THE app SHALL mascarar os valores informados em qualquer saída exibida ou registrada em log.

### Requisito 6 — Ações manuais e no IntelliJ

**História:** Como dev, quero que o app me diga exatamente o que fazer quando ele não puder fazer sozinho.

#### Critérios de aceite

1. WHEN o passo for `manual` ou `ide.setProjectJdk`, THE app SHALL exibir a instrução e esperar o dev clicar em "Feito".
2. WHEN o passo for `ide.createRunConfig`, THE app SHALL criar a run configuration pelo MCP do IntelliJ, de modo que ela apareça na IDE sem reabrir o projeto.
3. IF o MCP não responder, THEN THE app SHALL pausar o passo e pedir para reabrir o IntelliJ, com "Tentar de novo".

### Requisito 7 — Log de auditoria

**História:** Como dev, quero um registro do que foi feito na minha máquina, para anexar a um chamado se algo der errado.

#### Critérios de aceite

1. THE app SHALL gravar log local de cada passo (horário, ação, parâmetros, comando, código de saída, resultado da verificação), com credenciais mascaradas.
2. THE dev SHALL poder abrir a pasta do log.

### Requisito 8 — Escopo de escrita

**História:** Como dev, quero saber em quais pastas o app escreve, para confiar que ele não mexe no resto.

#### Critérios de aceite

1. THE executor SHALL escrever somente na pasta do projeto, em `~/dev/server/` (WildFly), em `~/.sdkman/` (via SDKMAN), em `~/.m2/settings.xml` (com backup) e na pasta temporária do sistema; instalações via `apt` ficam a cargo do sistema.

### Requisito 9 — Avanço

**História:** Como dev, quero só seguir para o run quando a instalação estiver resolvida.

#### Critérios de aceite

1. THE app SHALL liberar "Avançar" quando todos os passos marcados estiverem ok, já estavam ok ou foram pulados pelo dev.
2. WHILE houver passo falho não pulado ou passo em execução, THE app SHALL manter "Avançar" bloqueado.
3. IF o plano aprovado mudar (dev voltou ao passo 4), THEN THE app SHALL descartar o progresso da execução.

## Fora de escopo

Correção automática da aplicação que não subiu (spec 06), rodar a aplicação (spec 06),
criar banco ou carregar dump, desinstalar ou reverter passos.

## Decisões registradas

- 07/12: cliente MCP pela biblioteca oficial `@modelcontextprotocol/sdk` (DD-7).
- 07/12: SDKMAN é pré-requisito; não há ação de instalação do SDKMAN no catálogo (spec 03, req. 9).
- 07/12: endereço padrão do banco vem do `DATABASE_URL` do `.env.example` (DD-6).
- 08/12: diagnóstico da IA para passo que falha 3 vezes, com limite de 2 por passo (DD-11).
- 07/12: sem testes automatizados em TypeScript por enquanto; cada ação é conferida na mão.
