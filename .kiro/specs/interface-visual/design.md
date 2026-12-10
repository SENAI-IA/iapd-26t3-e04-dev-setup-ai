# Design — Interface visual

Base: `requirements.md` e `.kiro/steering/architecture.md` (regra 3: componentes não
conhecem o sistema).

## Visão geral

Duas camadas de componentes: `src/components/ui/` são os primitivos gerados pelo shadcn
(botão, card, diálogo, select...), e `src/components/*.tsx` são as telas do app, montadas
com esses primitivos. Nenhuma das duas acessa `window.devSetup`.

## Arquitetura

```
src/index.css          tokens shadcn (:root) + Tailwind (@theme inline)
src/theme.css          aliases dos tokens antigos → shadcn (só para steps.css)
src/App.css            reset mínimo, fonte e foco global
src/steps.css          estilos antigos dos passos, ainda não migrados para Tailwind
src/lib/utils.ts       cn(): junta classes (clsx + tailwind-merge)
src/components/ui/     primitivos shadcn: alert, badge, button, card, dialog, input,
                       label, progress, select, separator
src/components/        Header, Stepper, StepPanel, Footer, feedback e as telas de cada passo
```

## Componentes e interfaces

| Componente | Usa | Responsabilidade |
|------------|-----|------------------|
| `Header.tsx` | `sdlogo.png` | Logo, título e subtítulo |
| `Stepper.tsx` | `Progress`, ícones `Check`/`Lock` | Trilha de etapas e progresso (req. 2) |
| `StepPanel.tsx` | `Card`, `Button` | Ícone, posição, título, conteúdo, frase do que falta e navegação (req. 3, 4) |
| `feedback.tsx` | `Alert` | `Alert` por tom (ok, info, warn, fail) e bloco de log mono (req. 5) |
| `Footer.tsx` | — | Versões de Electron, Chromium e Node |

## Modelos de dados

```ts
// Props do Stepper (apresentação pura)
interface StepperProps {
  steps: Step[];
  current: number;
  unlocked: number;
  progress: number;
  onGoToStep: (index: number) => void;
}
```

Tokens principais (`src/index.css`, escala `oklch`, base `zinc`):

| Token | Uso |
|-------|-----|
| `--background` / `--foreground` | Página e texto |
| `--card` | Painel do passo |
| `--primary` | Passo atual e botão principal |
| `--muted-foreground` | Texto secundário |
| `--success` / `--warning` / `--destructive` | Concluído, aviso, erro |
| `--border` / `--input` / `--ring` | Bordas e foco |

## Decisões

**DD-1 — shadcn/ui em vez de CSS próprio.** Os componentes são copiados para o repositório
(`components.json`), então o time pode ler e alterar cada um. Os primitivos interativos
(diálogo, select) vêm do Radix, que já trata teclado e foco.

**DD-2 — Tema escuro único.** `color-scheme: dark` em `:root`. Sem toggle nem persistência.

**DD-3 — Estados do stepper por cor e ícone.** Concluído = `Check` em `--success`; atual =
`--primary`; futuro = número; bloqueado = `Lock` com opacidade reduzida e `disabled`.

**DD-4 — Migração gradual.** `steps.css` ainda usa os tokens antigos (`--c-1`, `--fg-muted`).
`theme.css` mapeia esses nomes para os do shadcn, para não migrar tudo de uma vez. Uso
novo dos tokens antigos não é permitido.

**DD-5 — Sem preflight do Tailwind.** `index.css` importa só `theme` e `utilities`, porque
`steps.css` e `App.css` ainda dependem dos resets do navegador.

## Tratamento de erros

Não se aplica. Erros de cada passo são exibidos pelo `feedback.tsx` (req. 5), com a
mensagem vinda do service.

## Estratégia de testes

- 🔎 `npm run typecheck` e `npm run build`.
- 👤 Task 4.1: navegar pelos 7 passos em 800 px e 1440 px, conferir foco por teclado e estados do stepper.

## Riscos

- Duas formas de estilo convivem (Tailwind e `steps.css`). Migrar `steps.css` para Tailwind reduz o que o time precisa explicar.
- `tech.md` diz "sem UI kit", o que contradiz o código. Atualizar o steering para o Kiro não seguir uma regra desatualizada.
