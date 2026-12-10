# Requisitos — Rodar no IntelliJ, validar e corrigir

> **Passos 6 e 7 do wizard.** Estado: ✅ implementado. Pendente: verificação com o sgn3
> num IntelliJ 2025.2+ (task 4.1).
> Depende de: specs 02, 03, 04 e 05.

## Introdução

Com o ambiente pronto (passo 5), o app manda o IntelliJ rodar a run configuration criada
no plano, acompanha o log e decide de forma **determinística** se a aplicação subiu. A IA
só entra se não subir: ela lê o log e propõe uma correção usando as mesmas ações do
catálogo (spec 04). No MVP há **1 tentativa** de correção.

- **Passo 6 — Rodar no IntelliJ:** executa e mostra o log até um resultado (subiu ou falhou).
- **Passo 7 — Validar e corrigir:** se subiu, mostra o relatório final; se falhou, oferece a
  correção da IA, aplica, roda de novo e mostra o relatório.

## Papel da IA

Regra do passo: **"subiu ou não" é decidido por regra, não pela IA.**

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Rodar a run configuration | ⚙️ Código + 👤 Dev | O app chama o MCP; o IntelliJ pede confirmação ao dev |
| Se a aplicação subiu | ⚙️ Código | Mensagens fixas do log (`readiness.ts`) **e** resposta HTTP < 500 |
| Porta e contexto da aplicação | ⚙️ Código | Extraídos do log; se não der, o dev informa |
| Causa provável da falha | 🧠 IA | Ler stack trace e log longo é tarefa de linguagem |
| Ações de correção | 🧠 IA | Escolhidas do mesmo catálogo do passo 4 |
| Se a correção é aceitável | ⚙️ Código | Mesmo validador do passo 4 |
| Enviar o log à IA e aplicar a correção | 👤 Dev | Consentimento antes do envio; aprovação antes de aplicar |
| Quantas tentativas | ⚙️ Código | `MAX_FIX_ATTEMPTS = 1`, fixo |
| Parar a aplicação na IDE | 👤 Dev | O app nunca mata processos da IDE |
| Credencial errada | 👤 Dev | A correção pede o valor de novo; a IA nunca inventa nem lê valores |

## Requisitos

### Requisito 1 — Pré-condições

**História:** Como dev, quero que o passo use o que já foi configurado antes, sem pedir tudo de novo.

#### Critérios de aceite

1. THE app SHALL usar o projeto aberto no IntelliJ pelo passo 2 e a run configuration criada no passo 5; este passo não configura a IDE.
2. IF o MCP não responder, THEN THE app SHALL pausar, pedir para reabrir o IntelliJ e oferecer "Tentar de novo".
3. IF o plano não tiver criado run configuration, THEN THE app SHALL listar as run configurations do projeto pelo MCP e pedir ao dev que escolha uma.

### Requisito 2 — Execução

**História:** Como dev, quero ver a aplicação subindo dentro da minha IDE, para já sair trabalhando nela.

#### Critérios de aceite

1. WHEN o dev clicar em "Rodar no IntelliJ", THE app SHALL executar a run configuration pelo MCP, sem esperar o processo terminar.
2. THE app SHALL avisar que o IntelliJ pode pedir confirmação para executar.
3. THE app SHALL acompanhar a saída do run em tempo real, com credenciais mascaradas.
4. IF o MCP estiver indisponível e a run configuration for do tipo Maven, THEN THE app SHALL oferecer "Rodar pelo terminal" com o mesmo goal e módulo, e informar que a aplicação não ficará na IDE.

### Requisito 3 — Critério de "subiu"

**História:** Como dev, quero uma resposta objetiva sobre a aplicação estar no ar, não uma opinião.

#### Critérios de aceite

1. THE app SHALL considerar a aplicação no ar quando (a) o log mostrar a mensagem de início do servidor sem erros de implantação e (b) a URL da aplicação responder HTTP com status abaixo de 500.
2. THE app SHALL descobrir a URL pelo log (porta HTTP e contexto); IF não for possível, THEN THE app SHALL pedir a URL ao dev.
3. THE app SHALL considerar falha: erro de implantação ou início no log, processo encerrado antes de subir, ou tempo limite estourado (10 min, porque a primeira execução baixa dependências).
4. WHEN a aplicação subir, THE app SHALL exibir a URL com o botão "Abrir no navegador".

### Requisito 4 — Correção pela IA (passo 7)

**História:** Como dev, quero que a IA leia o log por mim e proponha uma correção segura, mas só com a minha aprovação.

#### Critérios de aceite

1. IF a aplicação não subir, THEN THE app SHALL oferecer "Pedir correção à IA".
2. THE app SHALL enviar à IA o trecho relevante do log (erros e últimas linhas, mascarados), o plano executado com o resultado de cada passo, a varredura, os fatos do projeto e o resultado do passo 2.
3. BEFORE o primeiro envio de log, THE app SHALL informar que o log será enviado ao provedor e pedir confirmação.
4. THE IA SHALL responder com um diagnóstico em texto e um plano de correção no mesmo schema e com as mesmas ações do catálogo; THE app SHALL validá-lo com as mesmas regras do passo 4.
5. THE app SHALL exibir diagnóstico e correção ao dev, que aprova ou recusa.
6. WHEN o dev aprovar, THE app SHALL executar a correção pelo executor do passo 5 e rodar a aplicação de novo.
7. THE app SHALL aplicar no máximo 1 correção automática no MVP.
8. IF a falha persistir após a correção, THEN THE app SHALL parar e exibir o erro, o que foi tentado e o passo manual sugerido pela IA.
9. IF o erro for credencial ausente ou inválida, THEN THE correção SHALL pedir o valor ao dev (formulário do `.env`), nunca inventar ou ler valores.

### Requisito 5 — Reexecução

**História:** Como dev, quero que o app não mate processos da minha IDE.

#### Critérios de aceite

1. BEFORE rodar de novo, THE app SHALL pedir ao dev que pare a aplicação no IntelliJ e esperar a porta HTTP ficar livre.

### Requisito 6 — Relatório final

**História:** Como dev, quero um resumo do que aconteceu, para saber o estado do meu ambiente.

#### Critérios de aceite

1. WHEN o fluxo terminar, com sucesso ou não, THE app SHALL exibir: resultado, URL, ferramentas encontradas, passos executados (ok, já estavam ok, pulados, falhos), correção aplicada e tempo total.
2. THE app SHALL oferecer "Abrir pasta de logs".

### Requisito 7 — Avanço

#### Critérios de aceite

1. THE passo 6 SHALL liberar "Avançar" quando a execução chegar a um resultado (subiu ou falhou).
2. THE passo 7 é o último; o botão "Concluído" SHALL habilitar quando houver relatório.

## Fora de escopo

Mais de 1 tentativa de correção, depurar a aplicação, rodar testes, parar processos da
IDE, deploy remoto.

## Decisões registradas

- 07/12: 1 tentativa de correção no MVP (`MAX_FIX_ATTEMPTS = 1`).
- 07/12: nova ação `env.updateValues` no catálogo para credencial errada (DD-9).
- 07/12: o app não exige o "brave mode" do IntelliJ; o dev confirma a execução na IDE (DD-2).
