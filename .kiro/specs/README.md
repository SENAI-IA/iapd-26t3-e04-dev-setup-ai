# Specs do DevSetup AI

Cada funcionalidade tem uma pasta com **três arquivos, sempre os mesmos**, no padrão de
specs do Kiro:

```
.kiro/specs/<funcionalidade>/
├── requirements.md   # O QUÊ: histórias e critérios de aceite (EARS)
├── design.md         # COMO: arquitetura, contratos, decisões (DD-n)
└── tasks.md          # EM QUE ORDEM: tarefas rastreadas aos requisitos
```

Uma spec não tem outros arquivos. Se um assunto não cabe nos três, ele é outra spec.

## Pastas

O número da pasta é o número do passo no wizard (`src/steps.ts`). Specs transversais,
que valem para o app inteiro, não têm número.

| Pasta | Passo | Assunto |
|-------|:-----:|---------|
| `01-selecionar-projeto` | 1 | Escolha da pasta e navegação do wizard |
| `02-verificar-intellij` | 2 | IntelliJ Ultimate, projeto aberto e MCP |
| `03-varrer-maquina` | 3 | Coletores Python do que já está instalado |
| `04-planejar-com-ia` | 4 | Leitura do projeto, catálogo de ações e plano da IA |
| `05-instalar-e-configurar` | 5 | Executor do plano aprovado |
| `06-rodar-validar-corrigir` | 6 e 7 | Rodar no IntelliJ, decidir se subiu, 1 correção da IA |
| `arquitetura-limpa` | — | Camadas, contrato IPC e código explicável |
| `interface-visual` | — | Tema, componentes de UI e acessibilidade |

O código cita as specs por número e decisão, por exemplo `(spec 04, DD-6)`.

## O que vai em cada arquivo

### `requirements.md`

1. Cabeçalho: passo, estado, dependências.
2. **Introdução**: o problema em um parágrafo.
3. **Papel da IA**: tabela de quem decide cada ponto do passo (ver legenda abaixo).
4. **Requisitos**: `### Requisito N — título`, `**História:** Como…, quero…, para…`
   e `#### Critérios de aceite` numerados em EARS:
   - `WHEN <evento>, THE <sistema> SHALL <ação>`
   - `IF <condição>, THEN THE <sistema> SHALL <ação>`
   - `WHILE <estado>, THE <sistema> SHALL <ação>`
   - `WHERE <característica>, THE <sistema> SHALL <ação>`
5. **Fora de escopo** e **Decisões registradas** (com data).

### `design.md`

Seções fixas: **Visão geral**, **Arquitetura** (fluxo ponta a ponta), **Componentes e
interfaces**, **Modelos de dados**, **Decisões** (`DD-n`), **Tratamento de erros**,
**Estratégia de testes**, **Riscos**. Seção sem conteúdo fica com "Não se aplica."

### `tasks.md`

Lista de checkbox numerada, no formato do Kiro:

```markdown
- [x] 1. Grupo de tarefas
  - [x] 1.1 Tarefa pequena e verificável
    - detalhe do que fazer
    - _Requisitos: 2.1, 2.3 · Verificação: 🧪 test:scan_
```

Cada tarefa cita os critérios que atende e como foi conferida. A última tarefa de toda
spec é a verificação manual na máquina real.

## Legenda: papel da IA

O projeto usa IA em dois momentos diferentes. As specs separam os dois.

**No produto (o app rodando)**, na tabela "Papel da IA" do `requirements.md`:

| Ícone | Quem decide | Exemplo |
|:-----:|-------------|---------|
| 🧠 | **IA** (modelo de linguagem, passos 4 e 7) | Escolher quais ações do catálogo resolvem o que falta |
| ⚙️ | **Código determinístico** | Ler o `pom.xml`, validar o plano, decidir se a aplicação subiu |
| 👤 | **Dev** (usuário do app) | Aprovar o plano, digitar senhas, confirmar ações manuais |

Regra do produto: a IA **propõe**, o código **valida e executa**, o dev **aprova**.
A IA nunca escreve comando, nunca vê senha e nunca decide se algo deu certo.

**No desenvolvimento (o time construindo o app)**, no campo `Verificação` de cada task:

| Ícone | Como a tarefa foi conferida |
|:-----:|-----------------------------|
| 🧪 | Teste automatizado (`npm run test:scan`) |
| 🔎 | Checagem de tipos (`npm run typecheck`) e leitura do diff |
| 👤 | Conferência manual na máquina, por um integrante |

Fluxo de trabalho com o Kiro: o time escreve ou revisa o `requirements.md`, o Kiro
propõe `design.md` e `tasks.md`, o time revisa e aprova, o Kiro implementa uma task por
vez e o time confere cada uma pela verificação indicada antes de marcar `[x]`.
