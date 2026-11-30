# Requirements — Reestruturação do Frontend

## Contexto

Reestruturação visual/UX do frontend do **DevSetup AI**, mantendo a **mesma stack**
(Electron + React + TypeScript + Vite). Objetivo: melhorar a aparência e a
experiência sem alterar a arquitetura nem o comportamento funcional do wizard.

Escopo cobre **todo o frontend atual**: header, stepper, painel de etapa, ações,
footer e os 7 steps definidos em `src/steps.ts`.

## Restrições (constraints)

- RC-1: Manter a stack atual (Electron + React + TypeScript + Vite). Nenhuma
  dependência de framework de UI nova sem aprovação explícita.
- RC-2: Preservar o comportamento funcional existente: bloqueio de steps não
  liberados, regra de avanço do step `projeto`, seleção de pasta via
  `window.devSetup.selectProject`, exibição de versões no footer.
- RC-3: Não alterar o contrato do preload (`window.devSetup`) nem `src/steps.ts`
  (conteúdo dos steps permanece o mesmo).

## Requisitos

### R1 — Identidade visual consistente
QUANDO a aplicação é renderizada ENTÃO o sistema DEVE aplicar um conjunto único de
tokens de design (cores, tipografia, espaçamento, raios, sombras) centralizado,
de forma que todas as seções compartilhem a mesma linguagem visual.

**Critérios de aceite**
- Tokens definidos em um único ponto (CSS custom properties ou equivalente).
- Nenhum valor de cor/espaçamento "mágico" espalhado fora dos tokens.
- Paleta do tema escuro conforme tabela abaixo (fonte: `src/theme.css`).

**Paleta — tema escuro (dark índigo + gradiente índigo→violeta)**

| Grupo | Token | Valor | Uso |
|-------|-------|-------|-----|
| Fundo | `--bg-1` | `#07070d` | Página |
| Fundo | `--bg-2` | `#0b0b16` | Superfície secundária / backdrop |
| Componente | `--c-1` / `--c-2` / `--c-3` | `#11111f` / `#191a2c` / `#24253b` | Default / hover / active |
| Componente | `--c-1-rgb` | `17 17 31` | `--c-1` em canais RGB, para superfícies translúcidas (R8) |
| Borda | `--b-1` / `--b-2` / `--b-3` | `#262842` / `#363a5c` / `#4a4f78` | Default / hover / active |
| Alto contraste | `--hc-1` / `--hc-2` | `#eef0ff` / `#ffffff` | Superfícies claras |
| Texto | `--fg` | `#f1f2fb` | Texto primário |
| Texto | `--fg-muted` | `#9ca0c4` | Texto secundário |
| Acento | `--accent` | `#6366f1` | Bordas/anel de foco |
| Acento | `--accent-rgb` | `99 102 241` | `--accent` em canais RGB, para brilhos e sombras |
| Acento | `--accent-hover` | `#4f46e5` | Hover sólido |
| Acento | `--accent-fg` | `#ffffff` | Texto sobre acento |
| Acento | `--accent-gradient` | `135deg, #4f46e5 → #7c3aed` | Botão primário, step ativo, progresso, logo |
| Acento | `--accent-gradient-hover` | `135deg, #4338ca → #6d28d9` | Hover do botão primário |
| Acento secundário | `--accent-2-rgb` | `34 211 238` (`#22d3ee`) | Apenas brilho de fundo |
| Status | `--ok` / `--ok-fg` | `#34d399` / `#052e1f` | Step concluído, badge ok |
| Status | `--warn` | `#fbbf24` | Badge warn |

- Acento (sólido ou gradiente) restrito a: step ativo, barra de progresso, botão
  primário, foco e logo do header.
- Texto branco sobre o gradiente usa tons 600 (`#4f46e5`, `#7c3aed`) para manter
  contraste ≥ 4.5:1 (R6).

### R2 — Stepper mais legível
QUANDO o usuário visualiza o stepper ENTÃO o sistema DEVE distinguir claramente os
estados `done`, `active`, `todo` e `locked`.
SE um step está bloqueado ENTÃO o sistema DEVE indicá-lo visualmente e impedir o
clique (comportamento atual preservado).

**Critérios de aceite**
- Estados visualmente distintos por cor e/ou ícone.
- A barra de progresso reflete o step atual.

### R3 — Painel de etapa
QUANDO uma etapa está ativa ENTÃO o sistema DEVE exibir ícone, título, descrição e
as ações da etapa com hierarquia visual clara.

**Critérios de aceite**
- Título e descrição com contraste e espaçamento adequados.
- O seletor de projeto (step `projeto`) mantém path, nome e badge Maven/ok/warn.

### R4 — Ações de navegação
QUANDO o usuário está em uma etapa ENTÃO o sistema DEVE apresentar os botões
"Voltar" e "Avançar" com estados habilitado/desabilitado coerentes com as regras
atuais (primeiro/último step e `canAdvance`).

### R5 — Responsividade
ENQUANTO a janela do app é redimensionada O SISTEMA DEVE manter o layout utilizável
sem quebra de conteúdo ou sobreposição.

**Critérios de aceite**
- Layout funcional em larguras típicas de janela desktop (ex: 800px a 1440px).

### R6 — Acessibilidade
QUANDO componentes interativos são renderizados ENTÃO o sistema DEVE preservar os
atributos de acessibilidade já existentes (`aria-current`, `aria-live`,
`role="progressbar"`, `aria-valuenow`) e garantir contraste mínimo adequado.

**Critérios de aceite**
- Elementos focáveis têm indicação de foco visível.
- Contraste de texto atende WCAG AA.

### R7 — Tema claro e escuro
QUANDO o usuário aciona o controle de tema ENTÃO o sistema DEVE alternar entre tema
escuro e claro, aplicando o conjunto de tokens correspondente a toda a interface.
ENQUANTO nenhuma preferência foi definida pelo usuário O SISTEMA DEVE adotar o tema
indicado pela preferência do sistema operacional (`prefers-color-scheme`).
QUANDO o usuário define um tema explicitamente ENTÃO o sistema DEVE persistir essa
escolha e reaplicá-la na próxima abertura do app.

**Critérios de aceite**
- Controle de alternância de tema visível e acessível (rótulo/`aria`).
- Ambos os temas respeitam contraste WCAG AA (R6).
- Preferência persistida localmente (ex: `localStorage`) e restaurada ao abrir.
- Sem preferência salva → segue `prefers-color-scheme` do SO.
- Transição de tema sem recarregar a aplicação.

### R8 — Marca d'água do logo e painel translúcido
QUANDO a aplicação é renderizada ENTÃO o sistema DEVE exibir o logo da marca
(`src/assets/sdlogo.png`) como marca d'água no fundo, atrás de todo o conteúdo.
ENQUANTO uma etapa está ativa O SISTEMA DEVE renderizar o painel da etapa
(`.panel`) com fundo translúcido, de modo que a marca d'água fique visível por trás.

**Critérios de aceite**
- Logo centralizado, ocupando 90% da tela (limitado pela menor dimensão da janela,
  pois o logo é quadrado).
- Logo monocromático na cor de alto contraste do tema (`--hc-2`, branco no tema
  escuro). O PNG é usado só como máscara (silhueta), sem as cores originais.
- Opacidade `0.04` (96% transparente): bem leve, sem competir com o conteúdo.
- Marca d'água não recebe cliques nem é anunciada por leitores de tela
  (`aria-hidden`, `pointer-events: none`).
- Painel da etapa com fundo `rgb(var(--c-1-rgb) / 0.35)` (35% opaco), mantendo
  borda `--b-1` e contraste de texto WCAG AA (R6).

## Fora de escopo

- Alterar o fluxo/lógica dos 7 steps.
- Novas funcionalidades no wizard.
- Alterar coletores Python, executores ou integração MCP.
- Migração de framework de UI.

## Assunções

- AS-1: "Mais bonito" = refinamento visual/UX (tokens, estados, hierarquia,
  responsividade, acessibilidade), não redesenho conceitual do fluxo.
- AS-2: "Tudo" = todas as seções do frontend atual listadas no Contexto.

> ⚠️ Confirmar AS-1 e AS-2. Se houver referência visual (Figma, mockup, paleta
> desejada), anexar antes de avançar para o design.
