// Catálogo de ações: tudo o que o app sabe fazer na máquina. A IA só escolhe daqui;
// comando, risco e sudo vêm deste arquivo, nunca da resposta da IA (spec 03, DD-2/DD-3).

export const ACTION_TYPES = [
  'sdkman.install',
  'sdkman.setDefault',
  'apt.install',
  'service.start',
  'docker.addUserToGroup',
  'wildfly.download',
  'env.createFromExample',
  'env.updateValues',
  'maven.installSettings',
  'maven.build',
  'ide.setProjectJdk',
  'ide.createRunConfig',
  'manual',
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export type Risk = 'baixo' | 'medio' | 'alto';

export const APT_PACKAGES = [
  'git', 'maven', 'curl', 'unzip', 'docker.io', 'docker-compose-v2', 'postgresql', 'postgresql-client',
] as const;
export const SERVICES = ['docker', 'postgresql'] as const;
export const SDKMAN_CANDIDATES = ['java', 'maven'] as const;
export const RUN_CONFIG_KINDS = ['maven', 'wildfly-local'] as const;

// Goals aceitos na run config Maven e o plugin que cada um exige no módulo.
export const MAVEN_RUN_GOALS: Record<string, string | null> = {
  'wildfly:dev': 'wildfly-maven-plugin',
  'wildfly:run': 'wildfly-maven-plugin',
  'spring-boot:run': 'spring-boot-maven-plugin',
  package: null,
};

export const SDKMAN_VERSION_PATTERN = /^[0-9][A-Za-z0-9.+-]*$/;
export const WILDFLY_VERSION_PATTERN = /^\d+\.\d+\.\d+\.Final$/;
export const MANUAL_INSTRUCTION_MAX = 300;

export type ParamRule =
  | { name: string; required: boolean; kind: 'enum'; values: readonly string[] }
  | { name: string; required: boolean; kind: 'pattern'; pattern: RegExp }
  | { name: string; required: boolean; kind: 'text'; maxLength: number }
  | { name: string; required: boolean; kind: 'list' }        // valores separados por vírgula
  | { name: string; required: boolean; kind: 'boolean' };

export interface CatalogEntry {
  label: string;
  requiresSudo: boolean;
  risk: Risk;
  params: ParamRule[];
  verification: string;            // texto exibido; {param} é trocado pelo valor
  description: string;             // usado no prompt
}

export const CATALOG: Record<ActionType, CatalogEntry> = {
  'sdkman.install': {
    label: 'Instalar via SDKMAN', requiresSudo: false, risk: 'baixo',
    params: [
      { name: 'candidate', required: true, kind: 'enum', values: SDKMAN_CANDIDATES },
      { name: 'version', required: true, kind: 'pattern', pattern: SDKMAN_VERSION_PATTERN },
    ],
    verification: 'Pasta ~/.sdkman/candidates/{candidate}/{version} existe',
    description: 'Instala um SDK (java ou maven) com o SDKMAN, sem sudo.',
  },
  'sdkman.setDefault': {
    label: 'Definir versão padrão no SDKMAN', requiresSudo: false, risk: 'baixo',
    params: [
      { name: 'candidate', required: true, kind: 'enum', values: SDKMAN_CANDIDATES },
      { name: 'version', required: true, kind: 'pattern', pattern: SDKMAN_VERSION_PATTERN },
    ],
    verification: '~/.sdkman/candidates/{candidate}/current aponta para {version}',
    description: 'Torna a versão instalada a padrão do terminal.',
  },
  'apt.install': {
    label: 'Instalar pacote do sistema', requiresSudo: true, risk: 'medio',
    params: [{ name: 'package', required: true, kind: 'enum', values: APT_PACKAGES }],
    verification: 'dpkg mostra {package} instalado',
    description: 'Instala um pacote via apt-get (pede a senha do sistema).',
  },
  'service.start': {
    label: 'Iniciar serviço', requiresSudo: true, risk: 'medio',
    params: [{ name: 'service', required: true, kind: 'enum', values: SERVICES }],
    verification: 'systemctl is-active {service}',
    description: 'Inicia um serviço do sistema (pede a senha do sistema).',
  },
  'docker.addUserToGroup': {
    label: 'Adicionar usuário ao grupo docker', requiresSudo: true, risk: 'medio',
    params: [],
    verification: 'Usuário aparece no grupo docker (vale após novo login)',
    description: 'Permite usar o Docker sem sudo.',
  },
  'wildfly.download': {
    label: 'Baixar WildFly', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'version', required: true, kind: 'pattern', pattern: WILDFLY_VERSION_PATTERN }],
    verification: 'SHA-1 confere e ~/dev/server/wildfly-{version} existe',
    description: 'Baixa o WildFly do GitHub para ~/dev/server/wildfly-<versão>. Desnecessário se o projeto usa wildfly-maven-plugin.',
  },
  'env.createFromExample': {
    label: 'Criar .env a partir do .env.example', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'keys', required: true, kind: 'list' }],
    verification: '.env tem as chaves e está no .gitignore',
    description: 'Pede ao dev os valores das chaves listadas e grava o .env do projeto.',
  },
  'env.updateValues': {
    label: 'Atualizar valores do .env', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'keys', required: true, kind: 'list' }],
    verification: '.env tem as chaves com valores novos',
    description: 'Pede de novo valores que já existem no .env (ex.: senha errada). Uso típico na correção.',
  },
  'maven.installSettings': {
    label: 'Instalar settings.xml do Maven', requiresSudo: false, risk: 'medio',
    params: [],
    verification: '~/.m2/settings.xml igual ao docker/settings.xml do projeto',
    description: 'Copia o docker/settings.xml do projeto para ~/.m2/settings.xml (mirror Maven da empresa), com backup do arquivo atual. Use antes de maven.build quando o README mandar copiar esse arquivo.',
  },
  'maven.build': {
    label: 'Compilar com Maven', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'useWrapper', required: true, kind: 'boolean' }],
    verification: 'Build termina com código 0',
    description: 'Roda package sem testes, com o mvnw do projeto quando useWrapper=true.',
  },
  'ide.setProjectJdk': {
    label: 'Configurar JDK do projeto no IntelliJ', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'jdkPath', required: true, kind: 'text', maxLength: 300 }],
    verification: 'Dev confirma que configurou',
    description: 'Instrução manual: File → Project Structure → SDK → caminho do JDK.',
  },
  'ide.createRunConfig': {
    label: 'Criar run configuration no IntelliJ', requiresSudo: false, risk: 'baixo',
    params: [
      { name: 'kind', required: true, kind: 'enum', values: RUN_CONFIG_KINDS },
      { name: 'goal', required: false, kind: 'enum', values: Object.keys(MAVEN_RUN_GOALS) },
      { name: 'module', required: false, kind: 'text', maxLength: 100 },
      { name: 'wildflyPath', required: false, kind: 'text', maxLength: 300 },
    ],
    verification: 'Run configuration aparece no IntelliJ',
    description: 'kind=maven usa goal e module (ex.: wildfly:dev em sgn-web); kind=wildfly-local usa wildflyPath.',
  },
  manual: {
    label: 'Passo manual', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'instruction', required: true, kind: 'text', maxLength: MANUAL_INSTRUCTION_MAX }],
    verification: 'Dev confirma que fez',
    description: 'Instrução para o dev executar e confirmar (o que o app não deve fazer sozinho).',
  },
};

export interface ActionParam { name: string; value: string }

export function paramValue(params: ActionParam[], name: string): string {
  return params.find((p) => p.name === name)?.value.trim() ?? '';
}

export function listParam(params: ActionParam[], name: string): string[] {
  return paramValue(params, name).split(',').map((v) => v.trim()).filter(Boolean);
}

export function describeVerification(action: ActionType, params: ActionParam[]): string {
  return CATALOG[action].verification.replace(/\{(\w+)\}/g, (_, name: string) => paramValue(params, name));
}

// Nome determinístico da run config: o passo 6 usa o mesmo nome para executá-la.
export function runConfigName(params: ActionParam[]): string {
  if (paramValue(params, 'kind') === 'wildfly-local') {
    return 'DevSetup - WildFly local';
  }
  const module = paramValue(params, 'module');
  return `DevSetup - ${paramValue(params, 'goal') || 'package'}${module ? ` (${module})` : ''}`;
}
