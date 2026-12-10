# Dificuldades para um avaliador testar o DevSetup AI

Este documento lista o que pode impedir ou atrasar um professor que vá testar o app, com a complexidade de cada ponto e as alternativas. O caso central: **o professor usa Windows** e o produto foi feito para **Linux** com **IntelliJ IDEA Ultimate**.

Como a complexidade foi estimada:

- **Para o avaliador:** esforço de quem vai testar (Baixa = poucos minutos; Média = até 1 hora; Alta = mais de 1 hora ou exige conhecimento técnico).
- **Para o time:** esforço de quem mantém o projeto para remover o problema. São estimativas de ordem de grandeza, não medições.

Os fatos abaixo foram conferidos no código e nas specs (`.kiro/specs/`, `scripts/scan/`, `electron/`, `shared/`). Onde o comportamento no Windows é uma dedução e não foi executado, o texto diz "provavelmente".

---

## 1. Resumo

| # | Dificuldade | Bloqueia o teste? | Complexidade (avaliador) | Complexidade (time) para remover |
|---|-------------|:-----------------:|:------------------------:|:--------------------------------:|
| 1 | O app foi feito para Linux e o professor usa Windows | Sim | Alta | Alta (portar) ou Baixa (usar VM) |
| 2 | IntelliJ IDEA **Ultimate** é obrigatório (pago, com teste de 30 dias) | Sim, no passo 2 | Média | Baixa a Média |
| 3 | O MCP Server do IntelliJ precisa ser ativado à mão | Sim, no passo 2 | Baixa | Baixa |
| 4 | O IntelliJ só é achado em certas pastas | Sim, no passo 2 | Baixa a Média | Baixa |
| 5 | Chave de API do Gemini | Sim, a partir do passo 4 | Média | Baixa |
| 6 | Pré-requisitos de ferramentas (Node 20+, Python 3, git, sessão gráfica) | Sim | Média | Baixa |
| 7 | O app instala software de verdade e pede senha de administrador | Não, mas assusta | Média | Média |
| 8 | Precisa de um projeto Java/Maven/WildFly para servir de alvo | Sim | Média | Baixa |
| 9 | Tempo e rede (instalações e primeira execução do Maven) | Não | Baixa | Baixa |

---

## 2. Detalhe de cada dificuldade

### 2.1 Linux versus Windows

**O que acontece.** O Electron, o React e o passo 1 (escolher a pasta e detectar `pom.xml`) são multiplataforma. O restante do produto assume Linux. Pontos encontrados no código:

| Onde | Dependência de Linux |
|------|----------------------|
| `scripts/scan/` (varredura e verificação do IntelliJ) | Python 3 (no Windows não vem instalado por padrão), leitura de `/proc`, `/usr/lib/jvm`, `~/.sdkman`, `/opt`, `/etc/os-release` |
| `scripts/scan/collectors/os_info.py` | Detecta `apt-get` e o grupo `sudo` |
| `electron/services/execution/actions/system.ts` e `types.ts` | Instala pacotes com `apt-get` e pede senha com `pkexec` (janela de autenticação do Linux) |
| `shared/catalog.ts` | O catálogo de ações é de Linux: `apt.install`, serviços e grupo `docker` |
| `electron/services/plan/planPrompt.ts` | O prompt da IA manda preferir SDKMAN, que é uma ferramenta de Linux e macOS |
| `scripts/scan/collectors/intellij.py` | Procura o IntelliJ em `~/.local/share/JetBrains/Toolbox`, snap, `/opt` e `~/idea*` |

**Efeito no Windows.** O avaliador provavelmente consegue abrir a janela e fazer o passo 1. No passo 2 a varredura falha por falta de Python ou por caminhos inexistentes, e o wizard bloqueia o avanço (requisito 6 da spec 07). Os passos 5 a 7 não funcionariam.

O escopo oficial já declara isso: "Windows, macOS" estão fora do MVP (`README.md`, `docs/contexto.md`, `.kiro/steering/product.md`). Portanto não é um defeito, é uma limitação conhecida que precisa ser comunicada ao avaliador.

**Alternativas:**

| Alternativa | Como funciona | Complexidade (avaliador) | Complexidade (time) | Observações |
|-------------|---------------|:------------------------:|:-------------------:|-------------|
| **A. Máquina virtual Linux pronta** | Entregar uma VM (VirtualBox ou VMware) com Ubuntu 24.04, Node, Python, git, IntelliJ, o app e o projeto de teste já instalados | Baixa a Média | Média (montar e testar a VM uma vez) | Resolve as dificuldades 1, 2, 4, 6 e 8 de uma vez. Arquivo grande (vários GB). Precisa de virtualização ligada na BIOS |
| **B. Demonstração ao vivo ou gravada** | O time roda no próprio Linux e o professor assiste, ou recebe um vídeo curto e um roteiro. O steering `defesa-oral.md` já prevê uma demo de 8 a 10 min | Baixa | Baixa | Não permite que o professor teste sozinho. É o caminho mais seguro para a defesa oral |
| **C. WSL2 com WSLg (Windows 11)** | Ubuntu dentro do Windows, com janelas gráficas Linux | Alta | Média | Em teoria roda o Electron. Riscos: `pkexec` precisa de agente de autenticação gráfico, serviços como Docker e PostgreSQL pedem `systemd`, e o IntelliJ do Windows e o app dentro do WSL não se enxergam pelo MCP sem configuração extra. Não foi testado |
| **D. Modo demonstração (dados simulados)** | Uma opção de execução que usa varredura, plano e MCP de mentira, sem instalar nada | Baixa | Média (estimativa de 3 a 5 dias, porque toca em scan, plano, execução e run) | Permite ver o fluxo no Windows se o Electron rodar, mas não prova que o produto funciona de verdade. Também fere a regra do projeto de não antecipar código que o time não saiba justificar; exige decisão do grupo |
| **E. Portar para Windows** | Reescrever coletores, executores e catálogo (winget ou Chocolatey em vez de apt, PowerShell em vez de bash, UAC em vez de pkexec) | Baixa | Alta (semanas) | Fora do escopo do MVP. Não recomendado agora |
| **F. Máquina Linux do laboratório ou acesso remoto** | O professor usa um computador Linux do SENAI ou um desktop remoto para a máquina do grupo | Média | Baixa a Média | Depende de infraestrutura e de combinar com a escola |

### 2.2 IntelliJ IDEA Ultimate é obrigatório

**O que acontece.** A spec 07 bloqueia o avanço do passo 2 sem IntelliJ **Ultimate** 2025.2 ou superior. O motivo registrado: a run configuration de WildFly (ação `ide.createRunConfig`) só existe na Ultimate. A edição Community é rejeitada de propósito. O app não instala nem atualiza o IntelliJ (decisão de 07/12).

**Dificuldades para o avaliador:**

- Baixar um arquivo de aproximadamente 1 GB ou mais e instalar.
- A Ultimate é paga. Há período de teste de 30 dias, e a JetBrains oferece licença gratuita para uso educacional (estudantes e professores). Confirmar as condições atuais no site da JetBrains antes de indicar ao professor.
- No Windows, o IntelliJ instalado não ajuda, porque o resto do app é Linux (item 2.1).

**Alternativas:**

| Alternativa | Complexidade (avaliador) | Complexidade (time) | Observações |
|-------------|:------------------------:|:-------------------:|-------------|
| **Entregar o IntelliJ já instalado na VM** (alternativa A acima) | Baixa | Baixa | O avaliador só precisa informar a licença ou usar o teste |
| **Guia curto de instalação e licença** no README, com link da licença educacional | Média | Baixa | Já temos o roteiro em `.tar.gz` usado nesta máquina |
| **Tornar o passo 2 não bloqueante**, usando o plano alternativo da spec 05 (requisito 2.4: rodar o goal Maven pelo terminal quando o MCP não responde) | Baixa | Média | Remove a exigência do IntelliJ para testar. Exige mudar a regra de bloqueio da spec 07 e aceitar que a aplicação não fica na IDE. É decisão de produto |
| **Aceitar a edição Community** | Baixa | Média a Alta | Perde a run configuration de WildFly. Contraria a decisão registrada na spec 07 |

### 2.3 MCP Server do IntelliJ desativado por padrão

**O que acontece.** O MCP vem embutido a partir da 2025.2, mas precisa ser ligado manualmente em *Settings → Tools → MCP Server → Enable* (a spec cita *Settings → AI → MCP Server*; o caminho exato varia entre versões). Ele só responde com a IDE aberta e só enxerga projetos abertos.

**Para o avaliador:** Baixa, quando existe instrução clara. O app já mostra o caminho (requisito 4.2 da spec 07).

**Alternativa:** deixar o passo a passo com imagem no guia do avaliador. Time: Baixa. Se usar a VM, deixar o MCP já ligado.

### 2.4 O IntelliJ só é encontrado em certas pastas

**O que acontece.** Foi o que ocorreu nesta máquina: o IntelliJ foi instalado em `~/dev/ide/idea` e o app mostrou "Não encontrado". O coletor (`scripts/scan/collectors/intellij.py`) procura só em:

- JetBrains Toolbox (`~/.local/share/JetBrains/Toolbox/apps/...`)
- snap
- `/opt/idea*`
- `~/idea*`
- o comando `idea` do PATH (o app só vê o PATH do terminal onde foi iniciado)

**Para o avaliador:** Baixa a Média, porque a mensagem não explica quais pastas são aceitas.

**Alternativas** (time: Baixa):

- Incluir no guia a instrução de instalar pelo Toolbox ou em `~/idea`.
- Aceitar uma variável de ambiente (por exemplo `IDEA_HOME`) ou um campo "escolher pasta do IntelliJ" na tela.
- Melhorar a mensagem de "não encontrado" listando os locais procurados.

### 2.5 Chave de API do Gemini

**O que acontece.** O passo 4 usa o Google Gemini (tier gratuito) e exige uma chave de API informada pelo usuário (spec 03, requisito 2). O avaliador precisa de conta Google, gerar a chave e aceitar o aviso de que o conteúdo enviado pode ser usado pelo Google para melhorar modelos (requisito 3.3). Cota gratuita pode estourar durante o teste.

**Para o avaliador:** Média.

**Alternativas:**

| Alternativa | Complexidade (avaliador) | Complexidade (time) | Observações |
|-------------|:------------------------:|:-------------------:|-------------|
| Time fornece uma chave temporária | Baixa | Baixa | Risco de vazamento e de cota. Revogar depois do teste. Nunca colocar a chave no repositório |
| Guia curto "como gerar a chave" | Média | Baixa | Mantém o avaliador independente |
| Usar outro provedor compatível com OpenAI (o código já tem `openAiCompatible.ts` e a interface permite trocar) | Média | Baixa | Pode exigir cartão de crédito em alguns provedores |

### 2.6 Pré-requisitos de ferramentas

**O que acontece.** Para rodar o app é preciso Node.js 20 ou superior, npm 10 ou superior, git, Python 3 (para os coletores) e uma sessão gráfica (X11 ou Wayland). O SDKMAN também é tratado como pré-requisito pelo prompt do plano. Sem SSH puro: sem tela, o Electron não abre.

**Para o avaliador:** Média, e Alta no Windows pelos motivos do item 2.1.

**Alternativa:** VM pronta (A), ou um script de verificação de pré-requisitos que diga exatamente o que falta. Time: Baixa.

### 2.7 O app instala software de verdade

**O que acontece.** Os passos 5 e 7 instalam JDK, Maven, Docker, PostgreSQL e WildFly na máquina do avaliador, alguns com `apt-get` e senha de administrador (`pkexec`). Quem testa pode não querer isso na própria máquina, e instalar pacotes de sistema tem risco de alterar o ambiente.

**Para o avaliador:** Média (receio, tempo, senha de administrador).

**Alternativas:**

- Testar numa VM descartável (alternativa A). É a opção mais segura. Time: Baixa.
- Fazer snapshot da VM antes do teste e reverter depois.
- Deixar claro no guia a lista do que será instalado e que cada passo com `sudo` mostra o comando antes de rodar (requisito 4.2 da spec 04).

### 2.8 Projeto-alvo para o teste

**O que acontece.** O app só faz sentido com um projeto Java/Maven que use WildFly e PostgreSQL. O avaliador pode não ter um. O projeto `java-teste-devsetup` foi criado nesta sessão para isso (WAR Jakarta EE 10, `pom.xml` com WildFly e PostgreSQL, `.sdkmanrc`, `.env.example`, `docker-compose.yml`). Ele ainda não foi compilado, porque o Maven não está instalado nesta máquina.

**Para o avaliador:** Média, sem um projeto pronto.

**Alternativa:** incluir um projeto de exemplo dentro do repositório (por exemplo `exemplos/java-teste`) e citá-lo no README. Time: Baixa. Compilar e subir esse projeto uma vez antes de entregá-lo.

### 2.9 Tempo e rede

**O que acontece.** O `npm install` baixa o Electron, a instalação baixa JDK, Maven e WildFly, e a primeira execução do Maven baixa dependências. O app prevê até 10 minutos de espera na primeira execução (spec 05, requisito 3.3). Sem rede estável, o teste falha.

**Para o avaliador:** Baixa, mas exige avisar o tempo esperado (em torno de 20 a 40 minutos no total, estimativa).

**Alternativa:** na VM pronta, deixar as dependências já baixadas. Time: Baixa.

---

## 3. Recomendação

1. **Curto prazo (baixo esforço):** combinar a **demonstração ao vivo** (alternativa B) com uma **VM Linux pronta** (alternativa A), com o IntelliJ instalado, o MCP ligado, o projeto de teste dentro e o app já com `npm install` feito. O professor com Windows só precisa de VirtualBox ou VMware e do arquivo da VM.
2. **Pequenas melhorias no app** (esforço baixo, vale mesmo sem VM): mensagem de "IntelliJ não encontrado" listando os locais aceitos, variável `IDEA_HOME` ou seleção manual da pasta, e uma tela inicial que avise "Este app requer Linux" quando `process.platform` for `win32`.
3. **Decisão do grupo:** se o professor precisa testar sem Linux e sem IntelliJ, as opções são o modo demonstração (D) e o passo 2 não bloqueante. Ambas mudam o escopo ou as specs, então devem ser decididas e registradas antes de implementar.
4. **Evitar agora:** portar para Windows (E). O esforço é alto e está fora do MVP.

## 4. Antes de entregar a qualquer avaliador

- [ ] Rodar o fluxo completo (passos 1 a 7) numa VM Linux limpa e anotar o tempo real.
- [ ] Compilar e subir o projeto de teste uma vez com Maven.
- [ ] Escrever o guia do avaliador (pré-requisitos, licença do IntelliJ, chave do Gemini, MCP).
- [ ] Revogar qualquer chave de API fornecida para o teste.
- [ ] Informar na primeira página que o produto é só para Linux (README já informa "no Linux", mas não destaca o impacto para quem usa Windows).
