# Requisitos — Interface visual

> **Spec transversal** (vale para todas as telas). Estado: ✅ implementado. Pendente:
> verificação manual (task 4.1).
> Depende de: `arquitetura-limpa` (componentes de apresentação pura).

## Introdução

Padroniza a aparência e a experiência do wizard sem mudar o fluxo: mesma linguagem visual
em todos os passos, estados claros no stepper e acessibilidade básica. A primeira versão
desta spec (07/12) previa tokens próprios em CSS, tema claro e escuro e o logo como marca
d'água. Em 08/12 (commit `a38e4e8`) a interface migrou para **Tailwind CSS + shadcn/ui**
com tema escuro único. Esta versão descreve o que está no código.

## Papel da IA

A IA do produto não participa desta spec. No desenvolvimento, o Kiro gerou os componentes
e o time conferiu visualmente.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Biblioteca de componentes e tema | 👤 Time | Escolha de produto; o código só aplica |
| Gerar componentes `ui/*` | ⚙️ CLI do shadcn | Código copiado para o repositório, não dependência de runtime |
| Adaptar telas aos componentes | 🧠 Kiro + 👤 Time | O Kiro propõe; o time confere em tela |
| Contraste e foco | 👤 Time | Conferência visual na task 4.1 |

## Requisitos

### Requisito 1 — Identidade visual consistente

**História:** Como dev, quero que todas as telas pareçam do mesmo app, para não estranhar ao trocar de passo.

#### Critérios de aceite

1. THE app SHALL definir as cores, raios e fontes como variáveis CSS num único ponto (`src/index.css`), no formato do shadcn/ui (`--background`, `--foreground`, `--primary`, `--success`, `--warning`, `--destructive`...).
2. THE componentes SHALL usar essas variáveis pelas classes do Tailwind (`bg-card`, `text-muted-foreground`), sem cor fixa no JSX.
3. THE app SHALL usar só o tema escuro.
4. WHILE existirem estilos antigos em `steps.css`, THE app SHALL manter aliases dos tokens antigos em `src/theme.css` apontando para os do shadcn, sem criar uso novo.

### Requisito 2 — Stepper legível

**História:** Como dev, quero ver de relance em que passo estou e quais faltam.

#### Critérios de aceite

1. THE stepper SHALL distinguir os estados concluído (check), atual (preenchido), futuro (número) e bloqueado (cadeado), por cor e por ícone, nunca só por cor.
2. IF um passo estiver bloqueado, THEN THE stepper SHALL impedir o clique e indicar "(bloqueado)" no título.
3. THE barra de progresso SHALL refletir o passo atual.

### Requisito 3 — Painel do passo

**História:** Como dev, quero que cada passo mostre o que é, o que fazer e o que falta, sempre no mesmo lugar.

#### Critérios de aceite

1. WHEN um passo estiver ativo, THE painel SHALL exibir ícone, posição ("Etapa N de 7"), título, descrição, conteúdo do passo e ações.
2. WHILE "Avançar" estiver desabilitado, THE painel SHALL exibir a frase do que falta (spec 01, req. 3.2).

### Requisito 4 — Ações de navegação

#### Critérios de aceite

1. THE painel SHALL apresentar "Voltar" e "Avançar" (ou "Concluído" no último passo) com estados habilitado e desabilitado coerentes com as regras de avanço.

### Requisito 5 — Feedback padronizado

**História:** Como dev, quero que sucesso, aviso e erro tenham sempre a mesma cara, para eu reconhecer na hora.

#### Critérios de aceite

1. THE app SHALL exibir avisos, erros e sucessos por um componente único (`feedback.tsx`), com `role="alert"` para erro e `role="status"` para os demais.
2. THE saída de comandos e logs SHALL ser exibida em fonte monoespaçada, com `role="log"`.

### Requisito 6 — Responsividade

#### Critérios de aceite

1. WHILE a janela for redimensionada entre 800 px e 1440 px, THE layout SHALL continuar utilizável, sem sobreposição.
2. WHERE a janela for estreita, THE stepper SHALL esconder os rótulos e manter os números e o título no tooltip.

### Requisito 7 — Acessibilidade

#### Critérios de aceite

1. THE elementos focáveis SHALL ter foco visível.
2. THE app SHALL manter `aria-current` no passo atual, `aria-live="polite"` no painel e rótulo na barra de progresso.
3. THE ícones decorativos SHALL ter `aria-hidden`.
4. THE contraste de texto SHALL atender WCAG AA.

## Fora de escopo

Alterar o fluxo dos 7 passos, coletores Python, executores ou MCP.

## Decisões registradas

- 07/12: refinamento visual, não redesenho do fluxo.
- 08/12: migração para Tailwind CSS 4 + shadcn/ui (estilo `new-york`, base `zinc`) e ícones `lucide-react`. Motivo: componentes acessíveis prontos (Radix) e menos CSS próprio. `[A CONFIRMAR]` com o time a justificativa registrada, porque `tech.md` ainda diz "sem UI kit".
- 08/12: removidos o tema claro (toggle e persistência) e o logo como marca d'água, previstos na versão de 07/12. O logo aparece só no cabeçalho. `[A CONFIRMAR]` com o time se a remoção foi intencional.
