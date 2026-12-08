# Requisitos — Verificação do IntelliJ (passo 2 do wizard)

> **Estado:** ✅ implementado (07/12). Pendente: validar o MCP numa instalação 2025.2+ (T4) e o teste manual (T11).
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

O app vai configurar o ambiente dentro do IntelliJ pelo MCP Server da IDE. O MCP só
enxerga projetos abertos na IDE, então este passo garante três coisas antes de seguir:
IntelliJ instalado, MCP ativo e **o projeto escolhido no passo 1 aberto no IntelliJ**.

A verificação é somente leitura. A única ação do passo é abrir o projeto no IntelliJ,
e ela só acontece quando o dev clica no botão "Abrir projeto no IntelliJ". O app não
instala, não atualiza e não reconfigura a IDE.

Fatos que orientam os requisitos (documentação JetBrains, *MCP Server*):
- O MCP Server vem embutido no IntelliJ **a partir da versão 2025.2**.
- Ele precisa ser ativado manualmente em *Settings → AI → MCP Server → Enable MCP Server*.
- Ele só responde com a IDE **em execução** e só acessa **projetos abertos**.

## Requisitos

### Requisito 1 — IntelliJ instalado

**História:** Como dev, quero ver se o IntelliJ já está instalado, para saber se posso seguir.

1. WHEN a verificação rodar, THE app SHALL verificar se o IntelliJ IDEA está instalado e exibir ✓ com a versão e a edição quando estiver.
2. IF o IntelliJ não for encontrado, THEN THE app SHALL exibir "não encontrado" e orientar o dev a instalar o IntelliJ IDEA Ultimate 2025.2 ou superior (ex.: pelo JetBrains Toolbox) antes de continuar.
3. WHERE houver mais de uma instalação, THE app SHALL usar a Ultimate de versão mais recente e listar as demais.
4. IF só houver IntelliJ Community, THEN THE app SHALL exibir ✗ "Edição Community não suportada: o app usa a run configuration de WildFly, que só existe na Ultimate."

### Requisito 2 — Versão compatível com MCP

1. THE app SHALL indicar ✓ quando a versão for ≥ 2025.2 e ✗ quando for menor, com o texto "versão sem MCP embutido; atualize para 2025.2 ou superior".

### Requisito 3 — Projeto aberto na IDE

**História:** Como dev, quero que o IntelliJ abra direto no projeto que escolhi, para não ter que procurar a pasta de novo.

1. THE app SHALL indicar se o projeto selecionado no passo 1 está aberto no IntelliJ.
2. WHILE o IntelliJ estiver instalado e o projeto não estiver aberto, THE app SHALL exibir o botão "Abrir projeto no IntelliJ".
3. WHEN o dev clicar em "Abrir projeto no IntelliJ", THE app SHALL abrir o IntelliJ já com o projeto do passo 1. Se a IDE já estiver aberta, o projeto abre nela.
4. THE app SHALL abrir somente a pasta escolhida no diálogo do passo 1, nunca um caminho vindo de outra origem.
5. WHEN o projeto for aberto, THE app SHALL orientar o dev a aguardar a IDE carregar e clicar em "Verificar novamente".

### Requisito 4 — MCP ativo

**História:** Como dev, quero ver se o MCP do IntelliJ está ativo, para saber se o app vai conseguir configurar a IDE.

1. WHILE o IntelliJ estiver em execução, THE app SHALL verificar se o MCP Server responde e exibir ✓ (ativo) ou ✗ (inativo).
2. IF o MCP estiver inativo, THEN THE app SHALL exibir o caminho para ativá-lo (*Settings → AI → MCP Server → Enable MCP Server*), sem executar nada.
3. IF o IntelliJ não estiver em execução, THEN THE app SHALL exibir o status do MCP como "não verificado (IDE fechada)".

### Requisito 5 — Início e segurança da verificação

1. WHEN o dev clicar em "Verificar IntelliJ", THE app SHALL iniciar a verificação. Entrar no passo não dispara nada.
2. WHEN a verificação terminar, THE app SHALL trocar o botão para "Verificar novamente".
3. THE verificação SHALL NOT instalar, fechar ou reconfigurar o IntelliJ, nem exigir `sudo`.

### Requisito 6 — Bloqueio do avanço

**História:** Como dev, quero ser impedido de seguir sem IntelliJ, MCP e projeto aberto, porque os passos seguintes configuram o ambiente pela IDE.

1. THE app SHALL liberar "Avançar" somente quando: o IntelliJ **Ultimate** estiver instalado, o MCP estiver ativo e o projeto do passo 1 estiver aberto na IDE.
2. WHILE "Avançar" estiver desabilitado, THE app SHALL exibir em uma frase o que falta (ex.: "Abra o projeto no IntelliJ para continuar.").
3. IF o dev voltar ao passo 1 e trocar de projeto, THEN THE app SHALL invalidar a verificação e bloquear este passo até verificar de novo.
4. THE resultado SHALL ficar disponível para os passos de plano (spec 03) e de execução (spec 05).

## Decisões registradas

- Início da verificação por botão, não automático (07/12).
- Sem IntelliJ instalado ou sem MCP ativo, o wizard não avança (07/12). O app **não
  instala nem atualiza o IntelliJ**; a spec 05 (req. 1.3) foi ajustada.
- A IDE deve abrir com o projeto do passo 1 (07/12). A abertura acontece neste passo, por
  botão, e o projeto aberto passa a ser condição para avançar.
- O MVP usa só o IntelliJ **Ultimate** (07/12). Motivo: a run configuration de WildFly
  (spec 03, ação `ide.createRunConfig`) só existe na Ultimate.
