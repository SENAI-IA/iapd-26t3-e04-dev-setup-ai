# Requisitos — Abrir IntelliJ, rodar e validar (com correção)

> **Estado:** ⬜ nada implementado. Existem apenas os steps placeholder `execucao` e
> `validacao` em `src/steps.ts`. Não há integração MCP, abertura do IntelliJ nem análise de log.

## Introdução

Depois do setup, o app abre o projeto no IntelliJ, executa a aplicação e valida se
sobe. Em caso de falha, a IA lê o log e propõe uma correção (1 tentativa no MVP).

## Requisitos

### Requisito 1 — Abertura e configuração da IDE

1. WHEN o setup terminar, THE app SHALL abrir o projeto no IntelliJ IDEA.
2. THE app SHALL configurar o JDK do projeto e a run configuration (ex.: WildFly) quando necessário.
3. IF o IntelliJ não estiver instalado, THEN THE app SHALL informar e oferecer instalá-lo como step do plano.

### Requisito 2 — Execução via MCP

1. THE app SHALL acionar o run do projeto no IntelliJ via MCP.
2. IF o MCP estiver indisponível, THEN THE app SHALL usar fallback por linha de comando (ex.: `mvn clean package` e deploy no WildFly) e informar o dev.
3. THE app SHALL capturar a saída do run para análise.

### Requisito 3 — Critério de "subiu"

1. THE app SHALL considerar a aplicação no ar quando o critério definido for atendido (ex.: mensagem de deploy do WildFly e resposta HTTP 200 na URL base).
2. THE app SHALL aplicar um tempo limite configurável e tratar o estouro como falha.
3. WHEN a aplicação subir, THE app SHALL marcar o setup como concluído e exibir a URL de acesso.

### Requisito 4 — Correção automática

1. IF a aplicação não subir, THEN THE app SHALL enviar à IA o log (sem credenciais), o plano executado e os fatos da máquina.
2. THE IA SHALL responder com um plano de correção no mesmo schema do plano original.
3. THE app SHALL exibir a correção ao dev antes de aplicá-la.
4. THE app SHALL aplicar no máximo 1 correção automática no MVP e então reexecutar a validação.
5. IF a falha persistir, THEN THE app SHALL parar e exibir erro, o que foi tentado e o passo manual sugerido.
6. IF o erro for falta de credencial, THEN THE app SHALL pedir o valor ao dev em vez de tentar corrigir sozinho.

### Requisito 5 — Relatório final

1. WHEN o fluxo terminar (com sucesso ou não), THE app SHALL exibir um resumo: ferramentas instaladas, versões, ações aplicadas e resultado.
