# Design — Reestruturação do Frontend

## Referência de mercado

**Vercel Geist** (design system de dev tools) + princípios do **Linear**:
- Escala de cinza deliberada (10 steps) como espinha dorsal — "ink is the brand".
- Dois backgrounds (bg-1 padrão, bg-2 diferenciação sutil).
- Camadas de componente: default / hover / active (Colors 1–3), borders (4–6),
  high-contrast (7–8), texto/ícones (9–10).
- Restrição cromática: acento usado com parcimônia; tipografia limpa, denso em
  informação, muito whitespace, sem "marketing".

Aplicado ao DevSetup AI: tema **dark-first** com matiz índigo, acento da marca
em gradiente índigo→violeta e o logo como marca d'água no fundo (R8). Mantém a stack atual (Electron + React + TS + Vite) — só muda a
camada de apresentação (CSS + estrutura de componentes).

## Design tokens (CSS custom properties)

Derivados do Geist dark scale. Definir em `:root` (ou `src/theme.css` importado
por `main.tsx`). Atende R1.

O tema é selecionado por atributo no elemento raiz: `:root[data-theme="dark"]`
(padrão) e `:root[data-theme="light"]`. Os tokens semânticos (`--bg-1`, `--fg`,
`--accent`, etc.) mudam por tema; o resto do CSS referencia só os tokens, então
nenhum seletor de componente precisa saber qual tema está ativo (R1, R7).

```css
/* Tokens invariantes (tipografia, raio, espaçamento) ficam em :root */
:root {
  --font-sans: "Geist", "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, "SF Mono", monospace;
  --radius-sm: 6px; --radius-md: 10px; --radius-lg: 14px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px;
  --space-4: 16px; --space-6: 24px; --space-8: 32px;
  --ring: 0 0 0 2px var(--bg-1), 0 0 0 4px var(--accent);
}

/* Tema escuro (padrão) — dark índigo + gradiente índigo→violeta (paleta: R1) */
:root,
:root[data-theme="dark"] {
  --bg-1: #07070d;  --bg-2: #0b0b16;
  --c-1: #11111f;   --c-2: #191a2c;   --c-3: #24253b;
  --c-1-rgb: 17 17 31;
  --b-1: #262842;   --b-2: #363a5c;   --b-3: #4a4f78;
  --hc-1: #eef0ff;  --hc-2: #ffffff;
  --fg-muted: #9ca0c4;  --fg: #f1f2fb;
  --accent: #6366f1;    --accent-hover: #4f46e5;  --accent-fg: #ffffff;
  --accent-rgb: 99 102 241;
  --accent-gradient: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  --accent-gradient-hover: linear-gradient(135deg, #4338ca 0%, #6d28d9 100%);
  --accent-2-rgb: 34 211 238; /* ciano — só brilho de fundo */
  --ok: #34d399;        --ok-fg: #052e1f;         --warn: #fbbf24;
  --shadow-1: 0 1px 2px rgb(0 0 0 / 0.4);
  --shadow-2: 0 1px 0 rgb(255 255 255 / 0.04) inset, 0 12px 40px rgb(0 0 0 / 0.55);
  --shadow-accent: 0 6px 20px rgb(var(--accent-rgb) / 0.35);
}

/* Tema claro — Geist light (near-white #fafafa, ink #171717) */
:root[data-theme="light"] {
  --bg-1: #ffffff;  --bg-2: #fafafa;
  --c-1: #ffffff;   --c-2: #f5f5f5;   --c-3: #ebebeb;
  --b-1: #eaeaea;   --b-2: #d4d4d4;   --b-3: #b8b8b8;
  --hc-1: #171717;  --hc-2: #000000;
  --fg-muted: #666666;  --fg: #171717;
  --accent: #0068d6;    --accent-hover: #0057b3;  --accent-fg: #ffffff;
  --ok: #297a3a;        --warn: #a35200;
  --shadow-1: 0 1px 2px rgb(0 0 0 / 0.06);
  --shadow-2: 0 4px 16px rgb(0 0 0 / 0.1);
}
```

> Fonte Geist é opcional (CDN/npm). Fallback `Inter`/system-ui mantém a estética
> sem adicionar dependência obrigatória (respeita RC-1).

## Tema claro/escuro (R7)

- **Atributo raiz** `data-theme` em `<html>`; CSS só referencia tokens.
- **Resolução inicial:** `localStorage['theme']` → se ausente, `prefers-color-scheme`
  → fallback `dark`. Aplicado antes do primeiro paint (script inline no
  `index.html`) para evitar flash de tema errado (FOUC).
- **Toggle:** componente `ThemeToggle` no header; alterna e persiste em
  `localStorage`. Estado gerido por hook `useTheme` (não toca o state machine do
  wizard).
- **Acessibilidade:** botão com `aria-label`/`aria-pressed`; ícone sol/lua.
- Ambos os temas validados para contraste WCAG AA (R6).


## Mapeamento componente → tokens

| Componente (classe atual) | Design |
|---|---|
| `.app` / `.app__backdrop` | `--bg-1`; backdrop sobre `--bg-2` com brilho radial `--accent-rgb` (topo) e `--accent-2-rgb` (canto inferior direito) |
| `.app__backdrop::after` | marca d'água (DD-7): `background: --hc-2` + `mask` com `sdlogo.png`, `inset: 5%`, `contain`, `opacity: 0.04` |
| `.app__header` / `.app__brand` | logo sobre `--accent-gradient` + `--shadow-accent`, título `--fg`, subtítulo `--fg-muted` |
| `.stepper__item--done` | dot `--ok`, check `--ok-fg` |
| `.stepper__item--active` | dot `--accent-gradient`, halo `--accent-rgb` + `--shadow-accent` |
| `.stepper__item--todo` | dot `--c-2`, texto `--fg-muted` |
| `.stepper__item--locked` | dot `--c-1`, ícone 🔒, `cursor: not-allowed`, opacidade reduzida |
| `.stepper__progress` | trilho `--c-3`, barra `--accent-gradient` com brilho, transição `width` suave |
| `.panel` | superfície translúcida `rgb(var(--c-1-rgb) / 0.35)` (R8), borda `--b-1`, `--radius-lg`, `--shadow-2` |
| `.panel__icon` | círculo `--c-2`, borda `--b-1` |
| `.panel__eyebrow` | `--fg-muted`, uppercase, letter-spacing |
| `.btn--primary` | bg `--accent-gradient`, texto `--accent-fg`, `--shadow-accent`; hover `--accent-gradient-hover` + `translateY(-1px)` |
| `.btn--ghost` | bg transparente, borda `--b-1`, hover `--c-2`/borda `--b-2` |
| `.project-picker__path` | `--font-mono`, bg `--c-2`, `--radius-sm` |
| `.project-picker__badge--ok` | texto/borda `--ok` |
| `.project-picker__badge--warn` | texto/borda `--warn` |
| `.app__footer` / `.app__versions` | `--fg-muted`, `--font-mono`, separadores `--b-1` |

## Decisões de design

- **DD-1 — Dark por padrão, com tema claro.** Padrão escuro (alinhado a
  Linear/Vercel), mas com tema claro completo alternável e persistente (R7). A
  troca é feita só por tokens via `data-theme`, sem mexer em CSS de componente.
- **DD-2 — Acento parcimonioso.** Acento (`--accent` / `--accent-gradient`) só
  em: step ativo, barra de progresso, botão primário, foco e logo do header. Resto
  é escala de cinza com matiz índigo. Gradiente em tons 600 para texto branco
  com contraste ≥ 4.5:1. (R1, R6)
- **DD-3 — Estados do stepper por cor + ícone**, nunca só cor (R2, R6).
- **DD-4 — Sem framework de UI novo.** Apenas CSS + tokens. Nenhuma dependência
  nova obrigatória (RC-1).
- **DD-5 — Estrutura de componentes.** Extrair JSX inline do `App.tsx` para
  componentes de apresentação (`Header`, `Stepper`, `StepPanel`, `ProjectPicker`,
  `Footer`) sem mudar estado/lógica — `App.tsx` continua dono do state machine
  (RC-2, RC-3). Reduz o arquivo de ~230 linhas e isola estilo.
- **DD-6 — Tema sem estado no wizard.** Tema gerido por hook `useTheme` +
  `data-theme` no `<html>`, isolado do state machine. Resolução antes do paint
  via script inline no `index.html` para evitar FOUC (R7).

- **DD-7 — Marca d'água por máscara CSS.** O logo (`src/assets/sdlogo.png`) é
  aplicado como `mask` em `.app__backdrop::after`, com a cor vinda de `--hc-2`.
  Assim a cor acompanha o tema (branco no escuro, preto no claro) sem precisar de
  um segundo asset. Não foi vetorizado: não há ferramenta de vetorização no
  ambiente e redesenhar à mão distorceria a marca. Acima de 447px o PNG é
  ampliado; com opacidade `0.04` a perda de nitidez não é perceptível. (R8)

## Estrutura de arquivos proposta

```
src/
├── App.tsx            # mantém state machine; compõe os componentes
├── theme.css          # tokens por tema (R1, R7)
├── App.css            # layout de alto nível
├── steps.ts           # inalterado (RC-3)
├── assets/
│   └── sdlogo.png     # logo da marca d'água — R8
├── useTheme.ts        # hook de tema (resolve/persiste/alterna) — R7
└── components/
    ├── Header.tsx
    ├── ThemeToggle.tsx  # controle de alternância de tema — R7
    ├── Stepper.tsx
    ├── StepPanel.tsx
    ├── ProjectPicker.tsx
    └── Footer.tsx
```

Cada componente recebe props tipadas; nenhum acessa `window.devSetup` além do que
`App.tsx` já orquestra (contrato preload inalterado — RC-2/RC-3).

## Responsividade (R5)

- Container central com `max-width` e `margin: auto`; padding fluido.
- Stepper: horizontal em janelas largas; colapsa rótulos (só dots + tooltip) abaixo
  de ~720px.
- `panel__actions`: botões lado a lado; empilham sob largura mínima.

## Acessibilidade (R6)

- Preservar `aria-current`, `aria-live`, `role="progressbar"`, `aria-valuenow`.
- `:focus-visible` com `--ring` em todos os interativos.
- Contraste alvo WCAG AA: `--fg` sobre `--c-1` e `--accent-fg` sobre `--accent`
  validados.

## Rastreabilidade requisito → design

| Req | Atendido por |
|-----|--------------|
| R1  | tokens em `theme.css`, DD-2 |
| R2  | mapeamento stepper, DD-3 |
| R3  | `.panel`, `ProjectPicker` |
| R4  | `.btn--primary`/`--ghost`, props de estado |
| R5  | seção Responsividade |
| R6  | seção Acessibilidade, `--ring` |
| R7  | tokens por tema (`data-theme`), `useTheme`, `ThemeToggle`, DD-1, DD-6 |
| R8  | `.app__backdrop::after`, `.panel` translúcido, `--c-1-rgb`, DD-7 |
