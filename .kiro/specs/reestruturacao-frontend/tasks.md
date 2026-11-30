# Tasks — Reestruturação do Frontend

Plano incremental. Cada tarefa é verificável e mantém o app funcional ao final.
Base: `requirements.md` + `design.md`. Stack inalterada (RC-1).

Verificação por tarefa: `npm run dev` sobe sem erro + build (`npm run build`)
passa + comportamento do wizard preservado (navegação, bloqueio de steps, seleção
de projeto).

## Fase 1 — Fundação de design

- [ ] **T1 — Criar `src/theme.css` com tokens**
  Definir todas as CSS custom properties do design (backgrounds, component bg,
  borders, high-contrast, texto, acento, tipografia, raio, espaçamento, sombra,
  ring). Importar em `src/main.tsx` antes de `App.css`.
  _Req: R1 · Design: DD-2, DD-4_

- [ ] **T2 — Fonte (opcional, sem dependência obrigatória)**
  Configurar `--font-sans`/`--font-mono` com fallback `Inter`/system-ui e mono do
  sistema. Se usar Geist, via `@font-face`/npm — senão fallback basta.
  _Req: R1 · Constraint: RC-1_

## Fase 2 — Extração de componentes (sem mudar lógica)

> `App.tsx` continua dono do state machine. Componentes são de apresentação,
> recebem props tipadas. Nenhum acessa `window.devSetup` (RC-2/RC-3).

- [ ] **T3 — `components/Header.tsx`**
  Mover logo SVG + título + subtítulo. Props: nenhuma (ou título/subtítulo).
  _Design: DD-5_

- [ ] **T4 — `components/Stepper.tsx`**
  Mover `<nav class="stepper">` + barra de progresso. Props: `steps`, `current`,
  `unlocked`, `progress`, `onGoToStep`. Preservar `aria-current`, `role=
  "progressbar"`, `aria-valuenow`, estados done/active/todo/locked.
  _Req: R2 · Design: DD-3_

- [ ] **T5 — `components/ProjectPicker.tsx`**
  Mover bloco do step `projeto`. Props: `project`, `selecting`, `onSelect`.
  Preservar path (mono), nome, badge ok/warn.
  _Req: R3_

- [ ] **T6 — `components/StepPanel.tsx`**
  Mover `<section class="panel">` (ícone, eyebrow, título, descrição, slot do
  ProjectPicker, ações). Props: `step`, `current`, `total`, `canAdvance`,
  `isFirst`, `isLast`, `onPrev`, `onNext` + children (ProjectPicker).
  Preservar `aria-live`.
  _Req: R3, R4_

- [ ] **T7 — `components/Footer.tsx`**
  Mover footer de versões. Props: `versions`. Render condicional preservado.
  _Design: DD-5_

- [ ] **T8 — Recompor `App.tsx`**
  Substituir JSX inline pelos componentes. Manter todo o state/handlers
  (`current`, `unlocked`, `project`, `selecting`, `goPrev`, `goNext`,
  `goToStep`, `selectProject`, `canAdvance`). Diff só remove markup, não lógica.
  _Constraint: RC-2, RC-3 · Verif: wizard funciona idêntico_

## Fase 3 — Estilização (aplicar tokens)

- [ ] **T9 — Reescrever `App.css` sobre tokens**
  Layout: `.app`, backdrop (gradiente radial sutil), container central com
  `max-width`. Substituir valores mágicos por `var(--*)`.
  _Req: R1_

- [ ] **T10 — Estilizar Header + Footer**
  Superfícies `--c-1`, bordas `--b-1`, texto `--fg`/`--fg-muted`, footer mono.
  _Req: R1_

- [ ] **T11 — Estilizar Stepper**
  Estados por cor + ícone (done/active/todo/locked), anel `--ring` no ativo,
  trilho/barra de progresso com transição suave.
  _Req: R2 · Design: DD-3_

- [ ] **T12 — Estilizar StepPanel + Botões**
  `.panel` (`--c-1`, `--b-1`, `--radius-lg`, `--shadow-2`), ícone em círculo,
  `.btn--primary` (acento), `.btn--ghost` (borda), estados hover/disabled.
  _Req: R3, R4 · Design: DD-2_

- [ ] **T13 — Estilizar ProjectPicker**
  Path em mono sobre `--c-2`, badges ok/warn com `--ok`/`--warn`.
  _Req: R3_

- [x] **T13a — Paleta índigo/violeta**
  Atualizar tokens de cor em `theme.css` conforme a paleta do R1 (gradiente de
  acento, `--accent-rgb`, `--ok-fg`, `--shadow-accent`) e aplicar em logo, step
  ativo, progresso e botão primário.
  _Req: R1, R6 · Design: DD-2_

- [x] **T13b — Marca d'água do logo + painel translúcido**
  Adicionar `src/assets/sdlogo.png`; `.app__backdrop::after` com `mask` do logo,
  cor `--hc-2`, `inset: 5%` + `contain` (90% da tela), `opacity: 0.04`. `.panel`
  com fundo `rgb(var(--c-1-rgb) / 0.35)`.
  _Req: R8 · Design: DD-7_

## Fase 4 — Responsividade e acessibilidade

- [ ] **T14 — Responsividade**
  Container fluido; stepper colapsa rótulos (<720px) mantendo dots + tooltip;
  ações empilham sob largura mínima. Testar 800–1440px.
  _Req: R5_

- [ ] **T15 — Acessibilidade**
  `:focus-visible` com `--ring` em todos interativos; confirmar `aria-*`
  preservados; validar contraste WCAG AA (`--fg`/`--c-1`, `--accent-fg`/
  `--accent`).
  _Req: R6_

## Fase 4.5 — Tema claro/escuro (R7)

- [ ] **T15a — Tokens por tema em `theme.css`**
  Separar tokens invariantes (tipografia/raio/espaçamento) dos tokens semânticos.
  Criar blocos `:root[data-theme="dark"]` (padrão) e `:root[data-theme="light"]`
  com a escala Geist light (near-white `#fafafa`, ink `#171717`). Ajustar
  `--ok`/`--warn`/sombras para contraste no claro.
  _Req: R7 · Design: tokens por tema, DD-1_

- [ ] **T15b — Resolução de tema antes do paint (anti-FOUC)**
  Script inline no `index.html`: lê `localStorage['theme']` → senão
  `prefers-color-scheme` → fallback `dark`; seta `data-theme` em `<html>` antes do
  primeiro render.
  _Req: R7 · Design: DD-6_

- [ ] **T15c — Hook `useTheme.ts`**
  Gerencia tema atual (`'dark' | 'light'`), aplica `data-theme` no
  `document.documentElement`, persiste em `localStorage`, expõe `toggle()`.
  Isolado do state machine do wizard.
  _Req: R7 · Design: DD-6_

- [ ] **T15d — `components/ThemeToggle.tsx`**
  Botão de alternância no header (ícone sol/lua). `aria-label` + `aria-pressed`.
  Usa `useTheme`.
  _Req: R7, R6_

- [ ] **T15e — Integrar no Header + estilizar**
  Posicionar `ThemeToggle` no `Header`; estilo sobre tokens; `:focus-visible`.
  Validar contraste WCAG AA nos dois temas.
  _Req: R7, R6_

## Fase 5 — Fechamento

- [ ] **T16 — Verificação final**
  `npm run build` limpo; `npm run dev` + navegação completa pelos 7 steps;
  seleção de projeto (badge Maven ok/warn); versões no footer; alternância de
  tema claro/escuro persistindo e sem FOUC; nenhum valor mágico fora dos tokens;
  revisar diff (sem alteração em `steps.ts` nem preload).
  _Req: todos · Constraint: RC-2, RC-3_

## Rastreabilidade tarefa → requisito

| Req | Tarefas |
|-----|---------|
| R1  | T1, T2, T9, T10, T13a |
| R2  | T4, T11 |
| R3  | T5, T6, T12, T13 |
| R4  | T6, T12 |
| R5  | T14 |
| R6  | T15, T15d, T15e |
| R7  | T15a, T15b, T15c, T15d, T15e |
| R8  | T13b |
| RC-2/RC-3 | T8, T16 |
