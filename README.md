# DevSetup AI

App desktop do curso **IA para Devs — SENAI**. O produto-alvo lê um projeto **Java/Maven** no **Linux** e prepara o ambiente até a aplicação subir (JDK, Maven, WildFly, PostgreSQL, Docker e IntelliJ IDEA).

**O que dá para fazer hoje, só com este arquivo:** clonar o repositório, instalar as dependências, abrir o app e selecionar a pasta de um projeto. Não é preciso abrir código, specs nem outros documentos.

**O que o app ainda não faz:** não varre a máquina, não chama IA, não instala JDK, Maven, WildFly, PostgreSQL ou Docker, e não abre o IntelliJ. A seção [Produto-alvo](#produto-alvo) descreve essa intenção. Não é um roteiro para executar agora.

Repositório: <https://github.com/SENAI-IA/iapd-26t3-e04-dev-setup-ai>

## Usar sem clonar

Para avaliar o app sem Node.js e sem o código. Precisa de Linux com sessão gráfica (Ubuntu 22.04 ou 24.04, inclusive em máquina virtual no Windows) e `python3`, que já vem no Ubuntu.

1. Baixe `DevSetup-AI-0.1.0.AppImage` na página de [Releases](https://github.com/SENAI-IA/iapd-26t3-e04-dev-setup-ai/releases).
2. Abra um terminal na pasta do download e rode:

   ```bash
   chmod +x DevSetup-AI-0.1.0.AppImage
   ./DevSetup-AI-0.1.0.AppImage
   ```

3. A janela **DevSetup AI** abre. A partir daí, siga o [passo 5](#5-usar-o-que-já-funciona).

Se aparecer `dlopen(): error loading libfuse.so.2`, instale o FUSE 2 e rode de novo: `sudo apt-get install -y libfuse2t64` no Ubuntu 24.04, ou `sudo apt-get install -y libfuse2` no 22.04.

Alternativa com instalação no menu de aplicativos: baixe o `.deb` do mesmo Release e rode `sudo apt install ./DevSetup-AI-0.1.0.deb`. O app aparece como **DevSetup AI**. Para remover: `sudo apt remove dev-setup-ai`.

A chave de IA é pedida na tela. Para deixar uma chave padrão, crie `~/.config/DevSetup AI/.env` com a linha `GEMINI_API_KEY=<sua chave>`.

## Instalar e usar

Para rodar a partir do código. Faça os passos na ordem. Cada um diz o que deve aparecer se deu certo.

### 1. Conferir a máquina

O app é uma janela nativa. Precisa de Linux com sessão gráfica (X11 ou Wayland) e de Node.js para instalar e subir o projeto.

```bash
node -v
npm -v
echo "DISPLAY=${DISPLAY:-vazio} WAYLAND=${WAYLAND_DISPLAY:-vazio}"
```

O esperado:

- `node -v` mostra `v20` ou maior (por exemplo `v20.18.0` ou `v22.x`).
- `npm -v` mostra `10` ou maior.
- `DISPLAY` ou `WAYLAND` não está `vazio`. Os dois vazios significam terminal sem tela (SSH puro). Nesse caso o Electron não abre janela; rode de novo numa sessão gráfica.

Se `node` ou `npm` não existirem, ou o Node for menor que 20, instale Node.js 22 LTS (atende o mínimo de 20) e repita a conferência:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v
npm -v
```

`git` também precisa estar disponível (`git --version`). No Ubuntu: `sudo apt-get install -y git`.

### 2. Obter o código

```bash
git clone https://github.com/SENAI-IA/iapd-26t3-e04-dev-setup-ai.git
cd iapd-26t3-e04-dev-setup-ai
```

Os comandos seguintes rodam nesta pasta, a raiz do repositório (onde está o `package.json`).

### 3. Instalar as dependências

É preciso rede. O npm baixa os pacotes e o binário do Electron.

```bash
npm install
```

Deu certo quando o comando termina sem erro e a pasta `node_modules/` existe. Uma mensagem `npm WARN deprecated` não impede o uso. Não é necessário commitar `node_modules/`.

### 4. Subir o app

```bash
npm run dev
```

Deu certo quando o terminal mostra as três coisas abaixo e a janela abre:

1. `VITE` `ready` e uma linha `Local: http://localhost:5173/` (se a porta 5173 estiver ocupada, use a URL que aparecer nessa linha).
2. Arquivos gerados `dist-electron/preload.js` e `dist-electron/main.js`.
3. Uma janela com o título **DevSetup AI** e o subtítulo **Prepara o ambiente de desenvolvimento de projetos Java automaticamente.** O rodapé mostra as versões de Electron, Chromium e Node.

O processo fica nesse terminal enquanto a janela estiver aberta. Alterações na interface recarregam a tela sozinhas.

### 5. Usar o que já funciona

A janela abre na **Etapa 1 de 7**, título **Selecionar projeto**. O botão **Avançar** começa desabilitado.

1. Clique em **Selecionar pasta do projeto**. O botão passa a **Abrindo…** e o sistema abre o diálogo de pasta.
2. Escolha a pasta do projeto Java e confirme. Cancelar o diálogo não muda a tela.
3. A etapa passa a mostrar o nome da pasta, o caminho completo e um destes avisos:
   - **✓ Projeto Maven (pom.xml encontrado)** — existe `pom.xml` na pasta escolhida.
   - **⚠ pom.xml não encontrado nesta pasta** — a pasta foi aceita, mas não é um projeto Maven na raiz.
4. O botão **Avançar** só habilita depois que uma pasta foi escolhida. **Trocar pasta** abre o diálogo de novo.
5. **Avançar** libera a etapa seguinte. **Voltar** retorna. Na trilha lateral, uma etapa já visitada pode ser reaberta; uma etapa ainda não alcançada permanece bloqueada.

As etapas 2 a 7 (**Selecionar IDE**, **Varrer máquina**, **Planejar com IA**, **Instalar e configurar**, **Abrir IDE e rodar**, **Validar e corrigir**) mostram título e descrição. Nenhum clique nelas instala software, chama um modelo ou abre o IntelliJ. **Avançar** apenas troca a etapa. Na etapa 7 o botão se chama **Concluído** e fica desabilitado.

### 6. Encerrar

Feche a janela do app. No Linux isso também encerra o `npm run dev` e libera o terminal. Outra forma é `Ctrl+C` no terminal onde o comando está rodando.

### Se algo falhar

| O que você vê | O que fazer |
|---------------|-------------|
| `command not found: node` ou `npm` | Volte ao passo 1 e instale o Node.js 22. |
| `node -v` menor que v20 | Instale o Node.js 22 pelo passo 1 e abra um terminal novo. |
| `DISPLAY=vazio` e `WAYLAND=vazio`, ou erro de display e nenhuma janela | Rode numa sessão gráfica (X11 ou Wayland), não em SSH sem tela. |
| `npm install` falha ao baixar o Electron | Confira a rede e rode `npm install` de novo. |
| Erro de pacote ou módulo ausente depois de mudar de branch | Apague `node_modules/` e rode `npm install` outra vez. |
| A URL não é a 5173 | Use a URL da linha `Local:` impressa pelo Vite. |
| A janela fechou e o terminal voltou ao prompt | Esperado. Para reabrir, rode `npm run dev` de novo. |

Checagem opcional, sem abrir janela:

```bash
npm run typecheck
```

Deu certo quando o comando termina sem erro de tipo.

## Produto-alvo

Quando o wizard estiver completo, o uso previsto é este. Hoje só o passo 1 executa de verdade.

| Passo | O que o produto vai fazer |
|:-----:|---------------------------|
| 1 | Selecionar a pasta do projeto Java |
| 2 | Confirmar a IDE — no MVP, IntelliJ IDEA |
| 3 | Varrer a máquina (JDK, Maven, WildFly, PostgreSQL, Docker) |
| 4 | A IA cruza a varredura com os requisitos do projeto e monta um plano |
| 5 | Instalar e configurar o que falta, na versão correta |
| 6 | Abrir o IntelliJ e tentar subir a aplicação |
| 7 | Se não subir, ler o log e fazer uma tentativa de correção |

A IA, no desenho do produto, só decide o plano. Scripts executam cada ação e devolvem um resultado verificável. Credenciais ficam no projeto (`.env` ou run configuration) e o app não as grava fora dele.

## Estado atual

| Área | Situação |
|------|----------|
| Wizard, navegação e regra de avanço | Implementado |
| Seleção de projeto (diálogo, nome da pasta e `pom.xml`) | Implementado |
| Varredura da máquina | Especificado, não executa |
| Plano com IA | Especificado, não executa |
| Instalação e configuração de ferramentas | Especificado, não executa |
| Abertura do IntelliJ e validação | Especificado, não executa |

## Stack

| Camada | Tecnologia |
|--------|------------|
| App | Electron 33 |
| Interface | React 18, TypeScript, Vite 5 |
| Contrato entre janela e sistema | IPC |
| Automação | Bash, apt, SDKMAN e scripts Python |
| IA | Google Gemini (tier gratuito) como padrão, com interface para trocar de provedor |
| Integração IDE | MCP (abrir IntelliJ e dar run) |
| IDE do MVP | IntelliJ IDEA |

## Outros comandos

| Comando | Efeito |
|---------|--------|
| `npm run dev` | Sobe o app em desenvolvimento, com recarga da interface |
| `npm run typecheck` | Checa os tipos, sem gerar arquivo e sem abrir janela |
| `npm run build` | Checa os tipos e gera o build em `dist/` e `dist-electron/` |
| `npm run preview` | Serve o build web pelo Vite, sem a janela do Electron |
| `npm run dist` | Gera o AppImage e o `.deb` em `release/` (ver [`docs/como-rodar.md`](docs/como-rodar.md)) |
| `npm run test:scan` | Executa os testes dos coletores Python da varredura |

## Arquitetura

A interface não mexe no sistema direto. Ela pede a uma ponte, que repassa ao processo do Electron. A seleção de projeto abre o diálogo nativo de pasta e verifica se existe `pom.xml` nessa pasta.

O desenho das camadas e como acrescentar um passo estão em [`docs/arquitetura.md`](docs/arquitetura.md). Esse arquivo não é necessário para instalar nem para usar o app.

## Estrutura do projeto

```
.
├── shared/            # contrato main↔renderer (canais IPC, tipos, catálogo de ações)
├── scripts/scan/      # coletores Python (IntelliJ, varredura, leitura do projeto) + testes
├── electron/          # processo principal
│   ├── main.ts        # ciclo de vida do app
│   ├── window.ts      # criação da janela
│   ├── preload.ts     # ponte segura (contextBridge)
│   ├── ipc/           # handlers IPC por domínio
│   └── services/      # lógica do sistema (ai, plan, execution, run, fix, ...)
├── src/               # interface (React + TypeScript)
│   ├── App.tsx        # composição
│   ├── steps.ts       # passos do wizard
│   ├── stepRules.ts   # regra de avanço por passo
│   ├── stepContent.tsx # conteúdo de cada passo
│   ├── hooks/         # estado de cada passo
│   ├── services/      # acesso à ponte window.devSetup
│   └── components/    # apresentação
├── docs/              # documentação (ver arquitetura.md)
└── fichas/            # fichas das dinâmicas
```

## Escopo do MVP

Dentro do alvo: projetos Java/Maven no Linux (Jakarta EE, JSF, PrimeFaces, Hibernate e afins), IDE fixa no IntelliJ IDEA, ferramentas JDK, Maven, WildFly, PostgreSQL e Docker, e uma tentativa automática de correção se a aplicação não subir.

Fora do MVP: várias tentativas de correção, outras stacks (Node, Python, Flutter), outras IDEs, Windows, macOS e deploy em produção.

## Documentação

Estes arquivos aprofundam o produto. Nenhum deles é necessário para o roteiro [Instalar e usar](#instalar-e-usar).

| Documento | Conteúdo |
|-----------|----------|
| [`docs/contexto.md`](docs/contexto.md) | Problema, solução, princípios e escopo |
| [`docs/arquitetura.md`](docs/arquitetura.md) | Camadas e extensão de um passo |
| [`docs/como-rodar.md`](docs/como-rodar.md) | Execução pelo IntelliJ e os mesmos problemas comuns |
| [`docs/DevSetup-AI.pdf`](docs/DevSetup-AI.pdf) | Pitch inicial |
| [`.kiro/specs/`](.kiro/specs/) | Requisitos de cada etapa do wizard |

## Licença

MIT, declarada em `package.json`.
