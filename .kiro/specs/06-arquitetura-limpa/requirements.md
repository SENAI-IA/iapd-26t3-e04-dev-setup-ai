# Requisitos — Arquitetura limpa e código explicável

> Refatoração sem mudança de comportamento. Motivação: o projeto passará por defesa
> oral; o código precisa ser limpo, em camadas e fácil de explicar.
> Regras permanentes: `.kiro/steering/architecture.md` e `clean-code.md`.
> Legenda: ✅ atendido · ✅ pendente.

## Avaliação do estado atual (diagnóstico)

Pontos fortes: base pequena (~500 linhas), componentes de apresentação já extraídos,
`steps.ts` como fonte única, segurança do Electron correta (`contextIsolation`,
`nodeIntegration: false`), comentários em português explicando o porquê.

Problemas que dificultam a explicação e o crescimento:

| # | Achado | Onde | Impacto |
|---|--------|------|---------|
| D1 | `App.tsx` acumula wizard, seleção de projeto, regra de avanço e declaração global de `Window` | `src/App.tsx` | Muitas responsabilidades; difícil de explicar e testar |
| D2 | Regra de avanço acoplada a string: `step.id === 'projeto'`; vai virar cadeia de `if` nos passos 2–7 | `src/App.tsx` | Não escala; erro de digitação passa batido |
| D3 | `Step.id` é `string`, sem união de ids | `src/steps.ts` | Sem checagem do compilador |
| D4 | Contrato IPC duplicado: canal `'project:select'` em dois arquivos; shape `{path,name,isMaven}` repetido no main e em `types.ts` | `electron/main.ts`, `preload.ts`, `src/types.ts` | Quebra silenciosa ao mudar um lado |
| D5 | `main.ts` mistura ciclo de vida, criação de janela, handler IPC e acesso a disco | `electron/main.ts` | Viola responsabilidade única |
| D6 | Renderer chama `window.devSetup` direto de `App`; sem camada de serviço | `src/App.tsx` | Difícil trocar/mocar a ponte |
| D7 | `selectProject` usa `try/finally` sem `catch`; falha do IPC fica sem feedback | `src/App.tsx` | Erro silencioso |
| D8 | `types.ts` genérico; `Window` tipado dentro de `App.tsx` | `src/` | Tipos espalhados |
| D9 | `steering/product.md` e `tech.md` eram placeholders; sem regras de arquitetura | `.kiro/steering` | IA e time sem norte comum |
| D10 | `package.json` sem script de verificação isolada de tipos | `package.json` | Conferência manual |

## Requisitos

### R1 — Contrato compartilhado main↔renderer
**História:** Como dev, quero um único lugar com tipos e canais IPC, para não haver divergência entre processos.
1. ✅ THE projeto SHALL ter `shared/ipc.ts` com as constantes de canais (ex.: `IPC.PROJECT_SELECT`) e `shared/types.ts` com `SelectedProject`.
2. ✅ THE `main`, o `preload` e o renderer SHALL importar canais e tipos de `shared/`, sem repetir strings ou shapes. (resolve D4, D8)
3. ✅ THE `tsconfig.json` SHALL incluir `shared` em `include`.

### R2 — Main enxuto e em fatias
**História:** Como dev, quero `main.ts` só com o ciclo de vida, para explicar cada arquivo em uma frase.
1. ✅ THE `electron/main.ts` SHALL conter apenas `whenReady`, `activate` e `window-all-closed`.
2. ✅ THE criação da janela SHALL ficar em `electron/window.ts`.
3. ✅ THE handler de seleção de projeto SHALL ficar em `electron/ipc/project.ts` e delegar a `electron/services/project.ts` a leitura de `pom.xml`. (resolve D5)
4. ✅ THE `preload.ts` SHALL expor a mesma API `window.devSetup` usando as constantes de `shared/ipc.ts`.

### R3 — Passos tipados e regras por passo
**História:** Como dev, quero que cada passo declare suas próprias regras, para não espalhar `if` por id.
1. ✅ THE `src/steps.ts` SHALL declarar `type StepId` como união dos 7 ids e `Step.id: StepId`. (D3)
2. ✅ THE regra "pode avançar" SHALL ser definida por passo (função `canAdvance(context)` na definição ou mapa `StepId → regra`), sem comparar `step.id` em `App.tsx`. (D2)
3. ✅ THE comportamento atual SHALL ser preservado: "Avançar" do passo `projeto` exige projeto selecionado; demais passos avançam livremente.

### R4 — App.tsx só compõe
**História:** Como dev, quero um `App.tsx` curto, para mostrá-lo na defesa sem se perder.
1. ✅ THE estado e as ações do wizard (`current`, `unlocked`, `goNext`, `goPrev`, `goToStep`, `progress`) SHALL ficar em `src/hooks/useWizard.ts`.
2. ✅ THE estado e a ação de seleção de projeto SHALL ficar em `src/hooks/useProjectSelection.ts`.
3. ✅ THE `App.tsx` SHALL ter no máximo ~60 linhas, apenas compondo hooks e componentes. (D1)
4. ✅ THE declaração global de `Window` SHALL ficar em `src/types/window.d.ts`. (D8)

### R5 — Camada de serviço no renderer
**História:** Como dev, quero uma única porta para o sistema, para trocar ou simular a ponte facilmente.
1. ✅ THE acesso a `window.devSetup` SHALL ocorrer só em `src/services/` (ex.: `projectService.ts`). (D6)
2. ✅ THE componentes e hooks SHALL chamar os services, nunca `window.devSetup` direto.

### R6 — Erros visíveis
**História:** Como dev, quero ver mensagem quando a seleção falhar, para não achar que o app travou.
1. ✅ IF a chamada IPC de seleção falhar, THEN THE app SHALL exibir mensagem em português na área do `ProjectPicker` e manter o estado anterior. (D7)
2. ✅ IF o dev cancelar o diálogo, THEN THE app SHALL manter o comportamento atual (sem erro).

### R7 — Documentação explicável
**História:** Como integrante, quero um mapa de arquitetura no README, para apresentar com apoio visual.
1. ✅ THE README SHALL ter a seção "Estrutura do projeto" atualizada para a estrutura alvo de `architecture.md`.
2. ✅ THE `docs/arquitetura.md` SHALL conter o diagrama de camadas e o fluxo ponta a ponta de "Selecionar projeto" (componente → hook → service → preload → ipc → service). 
3. ✅ THE cada arquivo de código SHALL iniciar com comentário de 1–2 linhas descrevendo sua responsabilidade.

### R8 — Qualidade verificável
1. ✅ THE `npm run build` SHALL passar sem erros nem imports não usados.
2. ✅ THE `package.json` SHALL ter `"typecheck": "tsc --noEmit"`. (D10)
3. ✅ THE fluxo manual SHALL ser conferido após a refatoração: selecionar pasta, cancelar, pasta sem `pom.xml`, bloqueio do "Avançar", voltar e avançar entre passos.

## Restrições
- RC-1: sem mudança visual nem de comportamento perceptível ao usuário.
- RC-2: sem novas dependências; nada de Redux, Zustand ou roteador.
- RC-3: não implementar features dos passos 2–7; apenas preparar o terreno.
