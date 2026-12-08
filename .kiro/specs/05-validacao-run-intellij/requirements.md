# Requisitos — Rodar no IntelliJ, validar e corrigir (passos 6 e 7 do wizard)

> **Estado:** ✅ implementado (07/12). Pendente: teste com o sgn3 num IntelliJ 2025.2+ (T10).
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

Com o ambiente pronto (passo 5), o app manda o IntelliJ rodar a run configuration
criada no plano, acompanha o log e decide de forma **determinística** se a aplicação
subiu. A IA só entra se não subir: ela lê o log e propõe uma correção usando as mesmas
ações do catálogo (spec 03). No MVP há **1 tentativa** de correção.

- **Passo 6 — Rodar no IntelliJ:** executa e mostra o log até um resultado (subiu ou falhou).
- **Passo 7 — Validar e corrigir:** se subiu, mostra o relatório final; se falhou, oferece
  a correção da IA, aplica, roda de novo e mostra o relatório.

## Requisitos

### Requisito 1 — Pré-condições

1. THE app SHALL usar o projeto aberto no IntelliJ pelo passo 2 (spec 07) e a run configuration criada no passo 5 (ação `ide.createRunConfig`); este passo não configura a IDE.
2. IF o MCP não responder, THEN THE app SHALL pausar, pedir para reabrir o IntelliJ e oferecer "Tentar de novo".
3. IF o plano não tiver criado run configuration, THEN THE app SHALL listar as run configurations do projeto pelo MCP e pedir ao dev que escolha uma.

### Requisito 2 — Execução

1. WHEN o dev clicar em "Rodar no IntelliJ", THE app SHALL executar a run configuration pelo MCP, sem esperar o processo terminar (servidor fica no ar).
2. THE app SHALL avisar que o IntelliJ pode pedir confirmação para executar e que o dev deve confirmar na IDE.
3. THE app SHALL acompanhar a saída do run em tempo real na tela, com credenciais mascaradas.
4. IF o MCP estiver indisponível e a run configuration for do tipo Maven, THEN THE app SHALL oferecer "Rodar pelo terminal" com o mesmo goal e módulo, e informar que a aplicação não ficará na IDE.

### Requisito 3 — Critério de "subiu"

1. THE app SHALL considerar a aplicação no ar quando as duas condições forem atendidas:
   (a) o log mostrar a mensagem de início do servidor sem erros de implantação, e
   (b) a URL da aplicação responder HTTP com status abaixo de 500.
2. THE app SHALL descobrir a URL pelo próprio log (porta HTTP e contexto da aplicação); IF não for possível, THEN THE app SHALL pedir a URL ao dev.
3. THE app SHALL considerar falha: mensagem de erro de implantação/início no log, processo encerrado antes de subir, ou tempo limite estourado (padrão 10 min, porque a primeira execução baixa dependências).
4. WHEN a aplicação subir, THE app SHALL exibir a URL com o botão "Abrir no navegador".

### Requisito 4 — Correção automática (passo 7)

1. IF a aplicação não subir, THEN THE app SHALL oferecer "Pedir correção à IA".
2. THE app SHALL enviar à IA: o trecho relevante do log (erros e as últimas linhas, com credenciais mascaradas), o plano executado com o resultado de cada passo, a varredura, os fatos do projeto e o resultado do passo 2.
3. BEFORE o primeiro envio de log, THE app SHALL informar que o log da execução será enviado ao provedor e pedir confirmação.
4. THE IA SHALL responder com um diagnóstico em texto e um plano de correção no mesmo schema e com as mesmas ações do catálogo do plano original; THE app SHALL validá-lo com as mesmas regras.
5. THE app SHALL exibir diagnóstico e correção ao dev, que aprova ou recusa.
6. WHEN o dev aprovar, THE app SHALL executar a correção pelo mesmo executor do passo 5 e rodar a aplicação de novo.
7. THE app SHALL aplicar no máximo 1 correção automática no MVP.
8. IF a falha persistir após a correção, THEN THE app SHALL parar e exibir o erro, o que foi tentado e o passo manual sugerido pela IA.
9. IF o erro for credencial ausente ou inválida, THEN THE correção SHALL pedir o valor ao dev (formulário do `.env`), nunca inventar ou ler valores.

### Requisito 5 — Reexecução

1. BEFORE rodar de novo, THE app SHALL pedir ao dev que pare a aplicação no IntelliJ (botão Stop) e esperar a porta HTTP ficar livre; o app não encerra processos da IDE.

### Requisito 6 — Relatório final

1. WHEN o fluxo terminar (com sucesso ou não), THE app SHALL exibir um resumo: resultado, URL, ferramentas encontradas na varredura, passos executados (ok, já estavam ok, pulados, falhos), correção aplicada e tempo total.
2. THE app SHALL oferecer "Abrir pasta de logs".

### Requisito 7 — Avanço

1. THE passo 6 SHALL liberar "Avançar" quando a execução chegar a um resultado (subiu ou falhou).
2. THE passo 7 é o último; o botão final fica "Concluído" quando houver relatório.
