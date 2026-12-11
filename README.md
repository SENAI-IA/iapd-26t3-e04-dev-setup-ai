# DevSetup AI

Aplicativo desktop do curso **IA para Devs — SENAI**. Ele analisa um projeto Java/Maven no Linux, verifica o ambiente, usa IA para montar um plano de instalação e acompanha a execução e a validação do projeto.

## Instalar e rodar a partir do código

A primeira tela abre sem chave de IA, IntelliJ ou projeto Java. Esses itens entram ao testar o [fluxo completo](#testar-o-fluxo-completo).

### 1. Conferir os pré-requisitos

Use **Linux com sessão gráfica** (X11 ou Wayland), uma conta de usuário comum e acesso à internet. O roteiro de instalação abaixo usa Ubuntu 22.04/24.04 ou um derivado com `apt`.

```bash
uname -s
git --version
python3 --version
node -v
npm -v
printf 'DISPLAY=%s WAYLAND_DISPLAY=%s\n' "${DISPLAY:-}" "${WAYLAND_DISPLAY:-}"
```

O esperado é `Linux`, Python 3, Node.js **22.x** e npm **10.x**. Confirme que `DISPLAY` ou `WAYLAND_DISPLAY` tem valor antes de abrir a janela. Se os dois estiverem vazios, abra um terminal na sessão gráfica ou use uma VM Linux com desktop.

Se faltarem Git, Python ou curl no Ubuntu, instale-os com o apt.

```bash
sudo apt-get update
sudo apt-get install -y git python3 curl ca-certificates
```

Se precisar instalar ou selecionar o Node.js 22, rode este bloco no Bash. Ele usa o [nvm](https://github.com/nvm-sh/nvm#installing-and-updating) no seu usuário.

```bash
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [ ! -s "$NVM_DIR/nvm.sh" ]; then
  git clone --depth 1 --branch v0.40.8 https://github.com/nvm-sh/nvm.git "$NVM_DIR"
fi
. "$NVM_DIR/nvm.sh"
nvm install 22
nvm use 22
node -v
npm -v
```

Se executar os próximos passos em outro terminal, carregue o `nvm.sh` e rode `nvm use 22` também nesse terminal.

### 2. Entrar na pasta do projeto

Se o código já estiver na máquina, entre na pasta que contém `package.json`, `package-lock.json` e `electron/`. Para obter uma cópia nova, clone o repositório.

```bash
git clone https://github.com/SENAI-IA/iapd-26t3-e04-dev-setup-ai.git
cd iapd-26t3-e04-dev-setup-ai
```

### 3. Instalar as dependências e compilar

Execute os dois comandos na raiz do repositório.

```bash
npm ci
npm run build
```

O primeiro comando instala as versões do `package-lock.json` e baixa o Electron. O segundo verifica o TypeScript e gera `dist/index.html`, `dist-electron/main.js` e `dist-electron/preload.js`. Prossiga quando os dois comandos terminarem com sucesso.

### 4. Abrir e verificar o aplicativo

Ainda na raiz, abra o Electron como usuário comum.

```bash
PYTHONDONTWRITEBYTECODE=1 ./node_modules/.bin/electron .
```

A instalação está validada quando a janela **DevSetup AI** mostrar a etapa **Selecionar projeto** e o botão **Selecionar pasta do projeto**. O processo fica ativo enquanto a janela estiver aberta. Feche a janela ou pressione `Ctrl+C` no terminal para encerrar.

Para trabalhar no código com recarga automática, use `PYTHONDONTWRITEBYTECODE=1 npm run dev`. Nesse modo, a URL que o Vite imprime é a interface de desenvolvimento. A janela do Electron é necessária para testar o seletor de pastas e as ações que acessam o sistema.

## Testar o fluxo completo

Para avançar pelas sete etapas, tenha em mãos a pasta de um projeto **Java/Maven** com `pom.xml` na raiz, o **IntelliJ IDEA Ultimate 2025.2 ou superior** com o servidor MCP habilitado e uma chave de API para o provedor escolhido. A tela aceita Gemini, OpenAI ou Claude.

| Etapa | Como executar e conferir |
|---|---|
| 1. Selecionar projeto | Clique em **Selecionar pasta do projeto**, escolha a raiz do projeto Java e confira o caminho e a indicação de que o `pom.xml` foi encontrado. |
| 2. Verificar IntelliJ | Clique em **Verificar IntelliJ**. Se necessário, abra o projeto na IDE, habilite **Settings → AI → MCP Server → Enable MCP Server** e clique em **Verificar novamente**. Confira a versão da IDE, o projeto aberto e o MCP ativo. |
| 3. Varrer máquina | Clique em **Iniciar varredura**. Confira o relatório de JDK, Maven, WildFly, PostgreSQL, Docker, SDKMAN e portas. |
| 4. Planejar com IA | Selecione o provedor e o modelo, informe a chave na interface e clique em **Salvar**. Clique em **Gerar plano**, confira os dados que serão enviados ao provedor e revise as ações antes de **Aprovar plano**. |
| 5. Instalar e configurar | Clique em **Iniciar instalação**. Acompanhe o resultado de cada ação e faça as confirmações manuais que o plano indicar. Instalações do sistema podem abrir o diálogo de autorização do Linux. |
| 6. Rodar no IntelliJ | Clique em **Rodar no IntelliJ** e acompanhe o log. Ao aparecer **Aplicação no ar**, confira a URL indicada com **Abrir no navegador**. |
| 7. Validar e corrigir | Consulte o resultado final. Se a execução falhar, o app pode propor uma correção com base no log. Revise a proposta antes de aplicá-la e verifique o resultado da nova execução. |

A chave é usada a partir da etapa 4. Se preferir configurar o Gemini por arquivo ao rodar pelo código, copie `.env.example` para `.env` na raiz e preencha `GEMINI_API_KEY` localmente. Mantenha a chave fora do Git.

### Projeto de exemplo para teste

Use o **Movie Catalog**, um catálogo de filmes em Java/Maven que roda com WildFly e MySQL via Docker Compose. O repositório é privado e requer acesso na organização SENAI-IA. [Movie Catalog no GitHub](https://github.com/SENAI-IA/iapd-26t3-e04-movie-catalog)

1. Clone o catálogo em uma pasta separada do DevSetup AI.

   ```bash
   git clone https://github.com/SENAI-IA/iapd-26t3-e04-movie-catalog.git
   ```

2. No DevSetup AI, clique em **Selecionar pasta do projeto** e escolha `iapd-26t3-e04-movie-catalog`, onde ficam o `pom.xml` e o `compose.yaml`.
3. Ao revisar o plano, confira se ele sobe só o banco com Docker Compose (com a porta publicada) e cria a run configuration `wildfly:dev` com o WildFly 42 baixado pelo app. A aplicação roda no IntelliJ, não num container. Depois de executar o plano, use a etapa **Rodar no IntelliJ** para verificar se o catálogo está no ar.
4. Clique em **Abrir no navegador** e confirme que a página do catálogo carregou. Rodando pelo IntelliJ, o endereço é `http://localhost:8080/`. Em uma instalação nova, a página exibe seis filmes de exemplo com capas.

## Diagnóstico e testes

| Sintoma | Como seguir |
|---|---|
| `node -v` mostra uma versão antiga | Carregue o nvm e rode `nvm use 22` no mesmo terminal que vai executar o npm. |
| `npm ci` falha ao baixar um pacote ou o Electron | Confira a conexão com a internet e repita `npm ci`. |
| Electron não abre e informa erro de display | Execute o comando em uma sessão gráfica Linux com acesso ao display. |
| Electron informa uma biblioteca ausente | Rode `ldd node_modules/electron/dist/electron` e procure `not found`. Instale o pacote da distribuição que fornece a biblioteca indicada. |
| A janela abriu, mas o wizard parou em uma etapa | Leia o erro exibido nessa etapa e consulte **Abrir pasta de logs** quando o botão estiver disponível. |

Checagens que também rodam em terminal sem sessão gráfica.

```bash
npm run build
npm run test:coverage
PYTHONDONTWRITEBYTECODE=1 npm run test:scan
```

`npm run test:coverage` roda os testes TypeScript e falha se a cobertura ficar abaixo de 60%. Os relatórios de cobertura ficam versionados em `coverage/ts/` e `coverage/python/`. Para gerar o relatório Python, veja a seção **Testes** de [docs/arquitetura.md](docs/arquitetura.md).

## Usar sem clonar

Para distribuir uma cópia instalável, gere os pacotes na máquina de quem tem o código.

```bash
npm ci
npm run dist
```

O empacotador gera o `.AppImage` e o `.deb` em `release/`. Transfira o arquivo gerado para a máquina Linux de destino. Com o AppImage, execute `chmod +x` no arquivo e abra-o pelo terminal. Com o `.deb`, rode `sudo apt install ./DevSetup-AI-0.1.0.deb` na pasta que contém o pacote e abra **DevSetup AI** pelo menu de aplicativos. No destino, o fluxo usa a sessão gráfica e o Python 3 do sistema.

## Desenvolvimento

O app usa Electron, React, TypeScript e Vite. A interface envia pedidos via IPC ao processo principal, que executa os serviços de varredura, planejamento e automação. Os coletores de sistema ficam em `scripts/scan/`.

- [Arquitetura](docs/arquitetura.md)
- [Contexto e escopo](docs/contexto.md)
- [Especificações do wizard](.kiro/specs/)

A licença MIT está declarada no `package.json`.
