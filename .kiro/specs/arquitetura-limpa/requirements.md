# Requisitos — Arquitetura limpa e código explicável

> **Spec transversal** (vale para o app inteiro). Estado: ✅ implementado. Pendente: ensaio
> de defesa (task 4.1). Regras permanentes: `.kiro/steering/architecture.md` e `clean-code.md`.

## Introdução

Refatoração sem mudança de comportamento, feita quando o app ainda tinha só o passo 1
(~500 linhas). O projeto passa por defesa oral, então o código precisa ser em camadas e
fácil de explicar. Esta spec também deu origem aos arquivos de steering, que valem para
todas as specs seguintes.

### Diagnóstico que motivou a spec

| # | Achado | Onde | Impacto |
|---|--------|------|---------|
| D1 | `App.tsx` acumulava wizard, seleção de projeto, regra de avanço e tipo global de `Window` | `src/App.tsx` | Difícil de explicar e testar |
| D2 | Regra de avanço acoplada a string (`step.id === 'projeto'`) | `src/App.tsx` | Viraria cadeia de `if` nos passos 2–7 |
| D3 | `Step.id` era `string` | `src/steps.ts` | Erro de digitação passava pelo compilador |
| D4 | Canal `'project:select'` e shape do projeto repetidos em dois arquivos | main, preload, renderer | Quebra silenciosa ao mudar um lado |
| D5 | `main.ts` misturava ciclo de vida, janela, IPC e disco | `electron/main.ts` | Viola responsabilidade única |
| D6 | Renderer chamava `window.devSetup` direto do `App` | `src/App.tsx` | Difícil trocar ou simular a ponte |
| D7 | `selectProject` com `try/finally` sem `catch` | `src/App.tsx` | Falha sem feedback |
| D8 | Tipos espalhados | `src/` | Sem fonte única |
| D9 | `product.md` e `tech.md` eram placeholders | `.kiro/steering` | IA e time sem regras comuns |
| D10 | Sem script de checagem de tipos | `package.json` | Conferência manual |

## Papel da IA

Esta spec é sobre o **desenvolvimento**, não sobre o produto. Aqui a IA é o Kiro,
usado pelo time para escrever o código.

| Ponto | Quem decide | Por quê |
|-------|:-----------:|---------|
| Diagnóstico D1–D10 | 🧠 Kiro + 👤 Time | O Kiro apontou os achados; o time confirmou cada um no código |
| Regras de arquitetura (steering) | 👤 Time | São as regras que a IA deve seguir; definidas pelo time, não pela IA |
| Implementação das tasks | 🧠 Kiro | Uma task por vez, seguindo o steering |
| Aceitar cada task | 👤 Time | Checagem de tipos, leitura do diff e roteiro manual antes de marcar `[x]` |
| Se o código é explicável | 👤 Time | Critério da defesa: qualquer integrante explica qualquer arquivo em 1 minuto |

O steering (`architecture.md`, `clean-code.md`, `tech.md`, `product.md`) entra no contexto
do Kiro em toda conversa. É assim que as regras desta spec continuam valendo nos passos 2 a 7.

## Requisitos

### Requisito 1 — Contrato compartilhado main↔renderer

**História:** Como dev, quero um único lugar com tipos e canais IPC, para não haver divergência entre processos.

#### Critérios de aceite

1. THE projeto SHALL ter `shared/ipc.ts` com as constantes de canais e `shared/types.ts` com os tipos trafegados. (D4, D8)
2. THE main, o preload e o renderer SHALL importar canais e tipos de `shared/`, sem repetir strings ou shapes.
3. THE `tsconfig.json` SHALL incluir `shared`.

### Requisito 2 — Main enxuto e em fatias

**História:** Como dev, quero `main.ts` só com o ciclo de vida, para explicar cada arquivo em uma frase.

#### Critérios de aceite

1. THE `electron/main.ts` SHALL conter apenas `whenReady`, `activate`, `window-all-closed` e o registro dos handlers.
2. THE criação da janela SHALL ficar em `electron/window.ts`.
3. THE handlers IPC SHALL ficar em `electron/ipc/` e delegar a regra a `electron/services/`. (D5)
4. THE `preload.ts` SHALL expor `window.devSetup` usando as constantes de `shared/ipc.ts`.

### Requisito 3 — Passos tipados e regras por passo

**História:** Como dev, quero que cada passo declare suas próprias regras, para não espalhar `if` por id.

#### Critérios de aceite

1. THE `src/steps.ts` SHALL declarar `type StepId` como união dos 7 ids. (D3)
2. THE regra "pode avançar" SHALL ser um mapa `StepId → regra`, sem comparar `step.id` em `App.tsx`. (D2)
3. THE comportamento do passo 1 SHALL ser preservado.

### Requisito 4 — App.tsx só compõe

**História:** Como dev, quero um `App.tsx` curto, para mostrá-lo na defesa sem me perder.

#### Critérios de aceite

1. THE estado e as ações do wizard SHALL ficar em `src/hooks/useWizard.ts`.
2. THE estado da seleção de projeto SHALL ficar em `src/hooks/useProjectSelection.ts`.
3. THE `App.tsx` SHALL ter no máximo ~60 linhas, apenas compondo hooks e componentes. (D1)
4. THE declaração global de `Window` SHALL ficar em `src/types/window.d.ts`. (D8)

### Requisito 5 — Camada de serviço no renderer

**História:** Como dev, quero uma única porta para o sistema, para trocar ou simular a ponte facilmente.

#### Critérios de aceite

1. THE acesso a `window.devSetup` SHALL ocorrer só em `src/services/`. (D6)
2. THE componentes e hooks SHALL chamar os services, nunca `window.devSetup` direto.

### Requisito 6 — Erros visíveis

**História:** Como dev, quero ver mensagem quando algo falhar, para não achar que o app travou.

#### Critérios de aceite

1. IF uma chamada IPC falhar, THEN THE app SHALL exibir mensagem em português e manter o estado anterior. (D7)
2. IF o dev cancelar o diálogo, THEN THE app SHALL manter o comportamento atual, sem erro.

### Requisito 7 — Documentação explicável

**História:** Como integrante, quero um mapa de arquitetura, para apresentar com apoio visual.

#### Critérios de aceite

1. THE README SHALL ter a seção "Estrutura do projeto" atualizada.
2. THE `docs/arquitetura.md` SHALL conter o diagrama de camadas e o fluxo ponta a ponta de "Selecionar projeto".
3. THE cada arquivo de código SHALL iniciar com comentário de 1–2 linhas descrevendo sua responsabilidade.
4. THE steering SHALL ter `product.md`, `tech.md`, `architecture.md` e `clean-code.md` preenchidos. (D9)

### Requisito 8 — Qualidade verificável

#### Critérios de aceite

1. THE `npm run build` SHALL passar sem erros nem imports não usados.
2. THE `package.json` SHALL ter `"typecheck": "tsc --noEmit"`. (D10)
3. THE fluxo manual SHALL ser conferido após a refatoração: selecionar pasta, cancelar, pasta sem `pom.xml`, bloqueio do "Avançar", voltar e avançar.

## Fora de escopo

Testes automatizados em TypeScript, implementação dos passos 2 a 7, lint e prettier.

## Decisões registradas

- 30/11: sem mudança visual nem de comportamento perceptível ao usuário.
- 30/11: sem biblioteca de estado (Redux, Zustand) nem roteador.
- 30/11: não implementar features dos passos 2 a 7 nesta spec; apenas preparar o terreno.
