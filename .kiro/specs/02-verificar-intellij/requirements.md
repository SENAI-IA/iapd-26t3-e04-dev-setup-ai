# Requisitos — Verificar IntelliJ

> **Passo 2 do wizard.** Estado: ✅ implementado. Pendente: validar o MCP numa instalação
> 2025.2+ (task 2.3) e a verificação manual (task 6.1).
> Depende de: spec 01. Usado por: specs 04, 05 e 06.

## Introdução

O app configura o ambiente dentro do IntelliJ pelo MCP Server da IDE. O MCP só enxerga
projetos abertos na IDE, então este passo garante três coisas antes de seguir: IntelliJ
Ultimate instalado, MCP ativo e o projeto do passo 1 aberto no IntelliJ.

A verificação é somente leitura. A única ação do passo é abrir o projeto no IntelliJ, e
ela só acontece quando o dev clica no botão. O app não instala, não atualiza e não
reconfigura a IDE.

Fatos da documentação JetBrains (*MCP Server*) que orientam os requisitos:
- O MCP Server vem embutido no IntelliJ a partir da versão 2025.2.
- Ele precisa ser ativado em *Settings → AI → MCP Server → Enable MCP Server*.
- Ele só responde com a IDE em execução e só acessa projetos abertos.

## Papel da IA

A IA não participa deste passo. O resultado é um dos fatos que o passo 4 envia à IA.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Onde o IntelliJ está, versão e edição | ⚙️ Código | Lido do `product-info.json`; é fato, não opinião |
| Se o projeto está aberto e o MCP ativo | ⚙️ Código | Lido de `recentProjects.xml` e de uma conexão HTTP local |
| Abrir o projeto na IDE | 👤 Dev | Só acontece quando o dev clica no botão |
| Ativar o MCP na IDE | 👤 Dev | O app mostra o caminho; não mexe nas configurações da IDE |
| Se o passo pode avançar | ⚙️ Código | Regra fixa `isIdeReady` |

## Requisitos

### Requisito 1 — IntelliJ instalado

**História:** Como dev, quero ver se o IntelliJ já está instalado, para saber se posso seguir.

#### Critérios de aceite

1. WHEN a verificação rodar, THE app SHALL verificar se o IntelliJ IDEA está instalado e exibir ✓ com a versão e a edição.
2. IF o IntelliJ não for encontrado, THEN THE app SHALL exibir "não encontrado" e orientar o dev a instalar o IntelliJ IDEA Ultimate 2025.2 ou superior (ex.: JetBrains Toolbox).
3. WHERE houver mais de uma instalação, THE app SHALL usar a Ultimate de versão mais recente e listar as demais.
4. IF só houver IntelliJ Community, THEN THE app SHALL exibir ✗ "Edição Community não suportada: o app usa a run configuration de WildFly, que só existe na Ultimate."

### Requisito 2 — Versão compatível com MCP

**História:** Como dev, quero saber se a minha versão do IntelliJ tem MCP, para atualizar antes de seguir.

#### Critérios de aceite

1. THE app SHALL indicar ✓ quando a versão for ≥ 2025.2 e ✗ quando for menor, com o texto "versão sem MCP embutido; atualize para 2025.2 ou superior".

### Requisito 3 — Projeto aberto na IDE

**História:** Como dev, quero que o IntelliJ abra direto no projeto que escolhi, para não procurar a pasta de novo.

#### Critérios de aceite

1. THE app SHALL indicar se o projeto do passo 1 está aberto no IntelliJ.
2. WHILE o IntelliJ estiver instalado e o projeto não estiver aberto, THE app SHALL exibir o botão "Abrir projeto no IntelliJ".
3. WHEN o dev clicar em "Abrir projeto no IntelliJ", THE app SHALL abrir o IntelliJ com o projeto do passo 1; se a IDE já estiver aberta, o projeto abre nela.
4. THE app SHALL abrir somente a pasta escolhida no diálogo do passo 1, nunca um caminho vindo de outra origem.
5. WHEN o projeto for aberto, THE app SHALL orientar o dev a aguardar a IDE carregar e clicar em "Verificar novamente".

### Requisito 4 — MCP ativo

**História:** Como dev, quero ver se o MCP do IntelliJ está ativo, para saber se o app vai conseguir configurar a IDE.

#### Critérios de aceite

1. WHILE o IntelliJ estiver em execução, THE app SHALL verificar se o MCP Server responde e exibir ✓ (ativo) ou ✗ (inativo).
2. IF o MCP estiver inativo, THEN THE app SHALL exibir o caminho para ativá-lo, sem executar nada.
3. IF o IntelliJ não estiver em execução, THEN THE app SHALL exibir o MCP como "não verificado (IDE fechada)".

### Requisito 5 — Início e segurança da verificação

**História:** Como dev, quero controlar quando a verificação roda, para que nada aconteça na minha máquina sem eu pedir.

#### Critérios de aceite

1. WHEN o dev clicar em "Verificar IntelliJ", THE app SHALL iniciar a verificação; entrar no passo não dispara nada.
2. WHEN a verificação terminar, THE app SHALL trocar o botão para "Verificar novamente".
3. THE verificação SHALL NOT instalar, fechar ou reconfigurar o IntelliJ, nem exigir `sudo`.

### Requisito 6 — Bloqueio do avanço

**História:** Como dev, quero ser impedido de seguir sem IntelliJ, MCP e projeto aberto, porque os passos seguintes configuram o ambiente pela IDE.

#### Critérios de aceite

1. THE app SHALL liberar "Avançar" somente quando o IntelliJ Ultimate estiver instalado, o MCP estiver ativo e o projeto do passo 1 estiver aberto na IDE.
2. WHILE "Avançar" estiver desabilitado, THE app SHALL exibir em uma frase o que falta (ex.: "Abra o projeto no IntelliJ para continuar.").
3. IF o dev voltar ao passo 1 e trocar de projeto, THEN THE app SHALL invalidar a verificação e bloquear este passo até verificar de novo.
4. THE resultado SHALL ficar disponível para o plano (spec 04) e para a execução (specs 05 e 06).

## Fora de escopo

Instalar ou atualizar o IntelliJ, outras IDEs, a edição Community, chamar tools do MCP
(isso é das specs 05 e 06).

## Decisões registradas

- 07/12: início da verificação por botão, não automático.
- 07/12: sem IntelliJ instalado ou sem MCP ativo, o wizard não avança; o app não instala nem atualiza a IDE.
- 07/12: a IDE abre com o projeto do passo 1, por botão, e o projeto aberto é condição para avançar.
- 07/12: o MVP usa só o IntelliJ Ultimate, porque a run configuration de WildFly (spec 04, ação `ide.createRunConfig`) só existe nela.
