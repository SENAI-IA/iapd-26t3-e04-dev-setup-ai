# Requisitos — Selecionar projeto e navegar no wizard

> **Passo 1 do wizard.** Estado: ✅ implementado. Pendente: verificação manual (task 4.1).
> Depende de: `arquitetura-limpa`. Usado por: todas as specs seguintes.

## Introdução

O dev abre o app, escolhe a pasta de um projeto Java/Maven e acompanha os 7 passos do
setup num wizard. Esta spec cobre a escolha da pasta, a navegação entre passos e a
regra de que um passo só libera o próximo quando estiver concluído. É o esqueleto onde
os outros passos se encaixam.

## Papel da IA

A IA não participa deste passo. Tudo é decidido por código ou pelo dev.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Qual pasta é o projeto | 👤 Dev | Só o dev sabe qual projeto quer preparar |
| Se a pasta é um projeto Maven | ⚙️ Código | Basta conferir se existe `pom.xml`; não há o que interpretar |
| Se o passo pode avançar | ⚙️ Código | Regra fixa por passo em `src/stepRules.ts` |
| Qual pasta os outros passos usam | ⚙️ Código | O main guarda a pasta do diálogo; nada vem do renderer |

## Requisitos

### Requisito 1 — Seleção da pasta do projeto

**História:** Como dev, quero escolher a pasta do projeto num diálogo nativo, para não digitar caminhos.

#### Critérios de aceite

1. WHEN o dev clicar em "Selecionar pasta do projeto", THE app SHALL abrir o diálogo nativo de seleção de diretório.
2. WHEN o dev escolher uma pasta, THE app SHALL exibir o nome, o caminho completo e se existe `pom.xml` na raiz.
3. IF o dev cancelar o diálogo, THEN THE app SHALL manter o projeto anterior, sem erro.
4. IF a pasta não tiver `pom.xml`, THEN THE app SHALL exibir o aviso "pom.xml não encontrado" e manter "Avançar" desabilitado até o dev escolher uma pasta com `pom.xml`.
5. IF a chamada ao sistema falhar, THEN THE app SHALL exibir "Não foi possível abrir a seleção de pasta. Tente novamente." e manter o projeto anterior.

### Requisito 2 — Passos do wizard

**História:** Como dev, quero ver todos os passos do setup e meu progresso, para saber o que falta.

#### Critérios de aceite

1. THE app SHALL exibir os 7 passos na ordem de `src/steps.ts`: projeto, ide, varredura, plano, instalação, execução e validação.
2. THE app SHALL indicar cada passo como concluído, atual, futuro ou bloqueado, e mostrar a barra de progresso.
3. THE app SHALL permitir voltar a passos já liberados e impedir o acesso a passos ainda bloqueados.

### Requisito 3 — Regra de avanço por passo

**História:** Como dev, quero que o app só me deixe avançar quando o passo atual estiver resolvido, para não chegar ao fim com o ambiente pela metade.

#### Critérios de aceite

1. THE app SHALL ter uma regra de avanço por passo, de forma que o compilador exija uma regra para cada passo.
2. WHILE a regra do passo atual não for atendida, THE app SHALL desabilitar "Avançar" e exibir em uma frase o que falta.
3. WHEN o passo atual for o último, THE botão SHALL se chamar "Concluído" e marcar o fluxo como concluído.

### Requisito 4 — Segurança da ponte Electron

**História:** Como dev, quero que a interface não tenha acesso livre ao sistema, para que um erro na tela não vire um comando na minha máquina.

#### Critérios de aceite

1. THE app SHALL manter `contextIsolation` ativo e `nodeIntegration` desativado.
2. THE renderer SHALL acessar o sistema somente pelas funções expostas no preload (`window.devSetup`).
3. THE main SHALL guardar a pasta escolhida no diálogo; os outros passos SHALL usar essa pasta, nunca um caminho enviado pelo renderer.

## Fora de escopo

- Lembrar a última pasta ou o progresso entre execuções do app.
- Projetos em que o `pom.xml` está só numa subpasta.

## Decisões registradas

- 07/12: pasta sem `pom.xml` bloqueia o avanço, porque o MVP é só para projetos Maven.
- 07/12: o app não persiste projeto nem progresso.
