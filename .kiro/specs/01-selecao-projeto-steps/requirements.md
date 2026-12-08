# Requisitos — Seleção do projeto e exibição dos steps

> Feature-semente. **Implementada** (commits `001752c` e `8636512`) em `src/App.tsx`,
> `src/steps.ts`, `electron/main.ts` e `electron/preload.ts`.
> Legenda: ✅ implementado · 🟡 parcial · ⬜ não implementado.

## Introdução

O dev abre o app, escolhe a pasta de um projeto Java e acompanha os steps do setup
em um wizard. É o esqueleto onde as demais features se encaixam.

## Requisitos

### Requisito 1 — Seleção da pasta do projeto

**História:** Como dev, quero escolher a pasta do projeto num diálogo nativo, para não digitar caminhos.

1. ✅ WHEN o dev clicar em "Selecionar pasta do projeto", THE app SHALL abrir o diálogo nativo de seleção de diretório. (`ipcMain.handle('project:select')`)
2. ✅ WHEN o dev escolher uma pasta, THE app SHALL exibir o nome, o caminho completo e se existe `pom.xml` na raiz.
3. ✅ IF o dev cancelar o diálogo, THEN THE app SHALL manter o estado anterior sem erro. (o handler retorna `null` e o estado não muda)
4. ✅ IF a pasta não tiver `pom.xml`, THEN THE app SHALL exibir o aviso e manter "Avançar" desabilitado até o dev escolher uma pasta com `pom.xml`. (badge "⚠ pom.xml não encontrado"; decisão de 07/12)

### Requisito 2 — Wizard de steps

**História:** Como dev, quero ver todos os steps do setup e meu progresso, para saber o que falta.

1. ✅ THE app SHALL exibir os steps na ordem definida em `src/steps.ts` (fonte única). São 7 steps: projeto, ide, varredura, plano, instalação, execução e validação.
2. ✅ THE app SHALL indicar cada step como concluído, ativo ou bloqueado e mostrar a barra de progresso.
3. ✅ WHILE nenhum projeto estiver selecionado, THE app SHALL desabilitar "Avançar" no step "Selecionar projeto".
4. ✅ THE app SHALL permitir voltar a steps já liberados e impedir acesso a steps ainda bloqueados.

### Requisito 3 — Segurança da ponte Electron

1. ✅ THE app SHALL manter `contextIsolation` ativo e `nodeIntegration` desativado.
2. ✅ THE renderer SHALL acessar o sistema somente por funções expostas no preload (`window.devSetup`: `versions` e `selectProject`).

## Lacunas conhecidas (ainda não cobertas)

- 🟡 **Steps 2 a 7 são só texto.** Mostram título e descrição, e o "Avançar" fica sempre habilitado. Cada spec seguinte deve definir a regra de liberação do seu step (ex.: step "Varrer máquina" só avança após varredura concluída).
- ⬜ **Step "Selecionar IDE":** passa a ser "Verificar IntelliJ" (instalação + MCP, somente leitura). Ver spec `07-verificacao-intellij`.
- **Estado do wizard não persiste** (fora do MVP, decisão de 07/12). Fechar o app perde o projeto selecionado e o progresso.
- ⬜ **Testes automatizados:** não há nenhum (o `package.json` não tem runner).
- ⬜ **Validação do caminho no main:** o handler só checa `pom.xml`. Falta checar permissão de leitura e tratar o caso de a pasta ser um submódulo (`pom.xml` só em subpasta).

## Decisões registradas (07/12)

- Pasta sem `pom.xml` bloqueia o avanço (o MVP é só para projetos Maven).
- O app **não** lembra a última pasta escolhida nem o progresso entre execuções (fora do MVP).
