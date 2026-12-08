// Comandos que o dev roda no próprio terminal quando falta o SDKMAN (spec 02, req. 9).
// O app nunca executa esses comandos: o instalador é um script remoto sem verificação.

export interface PrerequisiteStep {
  text: string;
  command: string;
}

export const SDKMAN_INSTALL_STEPS: PrerequisiteStep[] = [
  { text: 'Instale as dependências do instalador', command: 'sudo apt install -y curl zip unzip' },
  { text: 'Rode o instalador oficial do SDKMAN', command: 'curl -s "https://get.sdkman.io" | bash' },
  { text: 'Carregue o SDKMAN no terminal atual', command: 'source "$HOME/.sdkman/bin/sdkman-init.sh"' },
  { text: 'Confira a instalação', command: 'sdk version' },
];

export const SDKMAN_REASON =
  'O DevSetup AI não instala o SDKMAN porque o instalador oficial é um script baixado da internet, ' +
  'sem verificação de integridade. Rode os comandos no seu terminal e clique em Varrer de novo.';
