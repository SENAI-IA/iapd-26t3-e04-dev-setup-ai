# Código limpo — padrões do projeto

Critério: **dá para ler em voz alta numa apresentação e ser entendido sem contexto.**

## Nomes
- Nome revela intenção: `canAdvance`, `unlockedUpTo`, não `flag`, `x`, `data2`.
- Funções são verbos (`selectProject`), booleanos começam com `is/has/can`.
- Um termo por conceito (sempre `project`, nunca alternar com `folder`/`dir`).
- Sem abreviações obscuras.

## Funções e componentes
- Faz uma coisa. Passou de ~30 linhas ou 2 níveis de indentação, extraia.
- Componente com mais de ~80 linhas ou com lógica de fluxo: extrair hook/subcomponente.
- Máximo ~4 props primitivas; acima disso, agrupar em objeto tipado.
- Early return em vez de `if` aninhado.

## TypeScript
- `strict` ligado; proibido `any` e `as` para silenciar erro. Use `unknown` + validação.
- Tipos explícitos nas fronteiras (props, retorno de service, payload IPC).
- Valores fixos como união: `type StepId = 'projeto' | 'ide' | ...`, não `string`.
- Sem números/strings mágicos: constante nomeada (`MAX_FIX_ATTEMPTS = 1`).

## Comentários
- Comente o **porquê**, não o quê. O código diz o quê.
- Todo arquivo começa com 1–2 linhas: responsabilidade dele no sistema.
- Sem código comentado, sem `TODO` sem dono/contexto.

## React
- Componentes de apresentação são puros (props → JSX).
- Estado derivado é calculado, não duplicado em `useState`.
- `useEffect` só para sincronizar com o mundo externo; justifique em comentário.

## Tratamento de erros
- Nunca `catch` vazio. Trate, converta em mensagem de UI ou propague.
- Mensagens de erro ao usuário em português e acionáveis.

## Segurança (resumo)
- Renderer nunca recebe `require`/`fs`. Tudo via `contextBridge`.
- Entrada vinda do renderer no main é **não confiável**: validar tipo e caminho.
- Comandos de shell: nunca concatenar string do usuário; usar `execFile` com argumentos.
- Chaves de IA fora do código e do git (variável de ambiente / armazenamento do SO).

## Checklist de PR / antes de apresentar
- [ ] `npm run build` passa sem warnings.
- [ ] Nenhum arquivo mistura camadas (ver `architecture.md`).
- [ ] Sem código morto, `console.log` de debug ou imports não usados.
- [ ] Cada arquivo novo tem o cabeçalho de responsabilidade.
- [ ] Alguém do grupo que não escreveu o código consegue explicá-lo.
