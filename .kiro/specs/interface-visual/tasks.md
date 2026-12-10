# Tasks — Interface visual

Base: `requirements.md` + `design.md`. Toda task deixa `npm run build` passando e o wizard
com o mesmo comportamento (navegação, bloqueio de passos, seleção de projeto).

- [x] 1. Fundação
  - [x] 1.1 Configurar Tailwind 4 e shadcn/ui (`components.json`, `src/index.css`, `src/lib/utils.ts`)
    - _Requisitos: 1.1, 1.3 · Verificação: 🔎_
  - [x] 1.2 Gerar os primitivos em `src/components/ui/`
    - _Requisitos: 1.2 · Verificação: 🔎_
  - [x] 1.3 Manter os aliases dos tokens antigos em `src/theme.css`
    - DD-4
    - _Requisitos: 1.4 · Verificação: 🔎_

- [x] 2. Componentes de layout
  - [x] 2.1 Extrair `Header`, `Stepper`, `StepPanel` e `Footer` do `App.tsx` como apresentação pura
    - _Requisitos: 2.1–2.3, 3.1, 4.1 · Verificação: 🔎_
  - [x] 2.2 Mostrar a frase do que falta no `StepPanel`
    - _Requisitos: 3.2 · Verificação: 🔎_
  - [x] 2.3 Criar `feedback.tsx` com `Alert` por tom e bloco de log
    - _Requisitos: 5.1, 5.2 · Verificação: 🔎_

- [x] 3. Responsividade e acessibilidade
  - [x] 3.1 Esconder os rótulos do stepper em janela estreita (`md:block`) e manter o tooltip
    - _Requisitos: 6.1, 6.2 · Verificação: 🔎_
  - [x] 3.2 Foco visível global, `aria-current`, `aria-live`, `aria-hidden` nos ícones
    - _Requisitos: 7.1–7.3 · Verificação: 🔎_

- [ ] 4. Fechamento
  - [ ] 4.1 Verificação manual: 7 passos em 800 px e 1440 px, navegação só por teclado, estados do stepper, contraste
    - _Requisitos: 2, 6, 7 · Verificação: 👤_
  - [ ] 4.2 Confirmar com o time as decisões marcadas `[A CONFIRMAR]` no `requirements.md` e atualizar o `tech.md`
    - _Requisitos: — · Verificação: 👤_
