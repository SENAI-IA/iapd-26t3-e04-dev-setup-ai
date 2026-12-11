// Catálogo de ações: tudo o que o app sabe fazer na máquina. A IA só escolhe daqui;
// comando, risco e sudo vêm deste arquivo, nunca da resposta da IA (spec 04, DD-2/DD-3).

export const ACTION_TYPES = [
  'sdkman.install',
  'sdkman.setDefault',
  'apt.update',
  'apt.install',
  'service.start',
  'service.stop',
  'docker.addUserToGroup',
  'docker.composeUp',
  'wildfly.download',
  'env.createFromExample',
  'env.updateValues',
  'maven.installSettings',
  'maven.purgeArtifact',
  'maven.build',
  'ide.setProjectJdk',
  'ide.createRunConfig',
  'manual',
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export type Risk = 'baixo' | 'medio' | 'alto';

export const APT_PACKAGES = [
  'git', 'maven', 'curl', 'zip', 'unzip', 'ca-certificates',
  'docker.io', 'docker-compose-v2', 'postgresql', 'postgresql-client',
] as const;
export const SERVICES = ['docker', 'postgresql'] as const;
export const SDKMAN_CANDIDATES = ['java', 'maven'] as const;
export const RUN_CONFIG_KINDS = ['maven', 'wildfly-local'] as const;

// Goals aceitos na run config Maven e o plugin que cada um usa. Todos sobem a aplicação:
// "package" ficou de fora porque só compila e o passo 6 esperaria um servidor que nunca sobe.
export const MAVEN_RUN_GOALS: Record<string, string> = {
  'wildfly:dev': 'wildfly-maven-plugin',
  'wildfly:run': 'wildfly-maven-plugin',
  'spring-boot:run': 'spring-boot-maven-plugin',
};

// Projeto sem o plugin no pom: o Maven roda o plugin pelas coordenadas, contra um WildFly local
// (wildflyPath). A 5.1.x ainda roda no Maven 3.6/3.8 das distribuições; a 6.x exige Maven 3.9.
export const WILDFLY_PLUGIN_COORDINATES = 'org.wildfly.plugins:wildfly-maven-plugin:5.1.5.Final';
export const WILDFLY_GOALS = ['wildfly:dev', 'wildfly:run'];

// Item de env da run config: "CHAVE=valor" ou só "CHAVE" (o dev informa o valor na hora).
export const RUN_ENV_ITEM_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*(=.*)?$/;
// Porta publicada pelo compose: "porta-no-host:porta-no-container".
export const PUBLISH_PATTERN = /^\d{2,5}:\d{2,5}$/;

export const SDKMAN_VERSION_PATTERN = /^[0-9][A-Za-z0-9.+-]*$/;
export const WILDFLY_VERSION_PATTERN = /^\d+\.\d+\.\d+\.Final$/;
// groupId:artifactId. Cada segmento começa com letra ou número: impede "..", que sairia do ~/.m2.
export const MAVEN_ARTIFACT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9][A-Za-z0-9_-]*)*:[A-Za-z0-9][A-Za-z0-9_.-]*$/;
export const COMPOSE_SERVICE_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;
export const JDK_PATH_MAX = 300;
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
  'apt.update': {
    label: 'Atualizar índice do apt', requiresSudo: true, risk: 'baixo',
    params: [],
    verification: 'apt-get update termina com código 0',
    description: 'Roda apt-get update. Use antes de apt.install quando o log disser "Unable to locate package", "has no installation candidate" ou 404 do repositório.',
  },
  'apt.install': {
    label: 'Instalar pacote do sistema', requiresSudo: true, risk: 'medio',
    params: [{ name: 'package', required: true, kind: 'enum', values: APT_PACKAGES }],
    verification: 'dpkg mostra {package} instalado',
    description: 'Instala um pacote via apt-get (pede a senha do sistema). zip, unzip e curl são exigidos pelo SDKMAN; ca-certificates corrige erro de certificado do curl.',
  },
  'service.start': {
    label: 'Iniciar serviço', requiresSudo: true, risk: 'medio',
    params: [{ name: 'service', required: true, kind: 'enum', values: SERVICES }],
    verification: 'systemctl is-active {service}',
    description: 'Inicia um serviço do sistema (pede a senha do sistema).',
  },
  'service.stop': {
    label: 'Parar serviço', requiresSudo: true, risk: 'medio',
    params: [{ name: 'service', required: true, kind: 'enum', values: SERVICES }],
    verification: 'systemctl is-active {service} não mostra active',
    description: 'Para um serviço do sistema. Uso típico: o postgresql local ocupa a porta 5432 que o container do compose precisa ("port is already allocated").',
  },
  'docker.addUserToGroup': {
    label: 'Adicionar usuário ao grupo docker', requiresSudo: true, risk: 'medio',
    params: [],
    verification: 'Usuário aparece no grupo docker (vale após novo login)',
    description: 'Permite usar o Docker sem sudo.',
  },
  'docker.composeUp': {
    label: 'Subir containers do docker compose', requiresSudo: false, risk: 'medio',
    params: [
      { name: 'file', required: true, kind: 'text', maxLength: 100 },
      { name: 'service', required: false, kind: 'pattern', pattern: COMPOSE_SERVICE_PATTERN },
      { name: 'publish', required: false, kind: 'pattern', pattern: PUBLISH_PATTERN },
    ],
    verification: 'docker compose -f {file} ps mostra os serviços rodando',
    description: 'Roda "docker compose -f <file> up -d" na raiz do projeto. file deve ser um dos composeFiles do projeto; service (opcional) sobe só aquele serviço (ex.: o banco). publish (exige service) publica a porta do serviço em 127.0.0.1, como "3307:3306" (host:container), para a aplicação rodando fora do Docker alcançar o banco; o projeto não é alterado.',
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
  'maven.purgeArtifact': {
    label: 'Apagar artefato do cache do Maven', requiresSudo: false, risk: 'medio',
    params: [{ name: 'artifact', required: true, kind: 'pattern', pattern: MAVEN_ARTIFACT_PATTERN }],
    verification: 'Pasta do artefato {artifact} não existe em ~/.m2/repository',
    description: 'Apaga só a pasta de um artefato (groupId:artifactId) em ~/.m2/repository para o Maven baixar de novo. Use quando o log citar jar corrompido ("invalid LOC header", "zip END header not found", "Checksum validation failed") e coloque maven.build depois.',
  },
  'maven.build': {
    label: 'Compilar com Maven', requiresSudo: false, risk: 'baixo',
    params: [
      { name: 'useWrapper', required: true, kind: 'boolean' },
      { name: 'clean', required: false, kind: 'boolean' },
      { name: 'forceUpdate', required: false, kind: 'boolean' },
      { name: 'jdkPath', required: false, kind: 'text', maxLength: JDK_PATH_MAX },
    ],
    verification: 'Build termina com código 0',
    description: 'Roda package sem testes, com o mvnw do projeto quando useWrapper=true. clean=true apaga o target antes (classes de outro JDK). forceUpdate=true usa -U (dependência que falhou ficou "cached in the local repository"). jdkPath define o JAVA_HOME do build ("invalid target release", "release version X not supported").',
  },
  'ide.setProjectJdk': {
    label: 'Configurar JDK do projeto no IntelliJ', requiresSudo: false, risk: 'baixo',
    params: [{ name: 'jdkPath', required: true, kind: 'text', maxLength: JDK_PATH_MAX }],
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
      { name: 'env', required: false, kind: 'list' },
    ],
    verification: 'Run configuration aparece no IntelliJ',
    description: 'kind=maven usa goal e module (ex.: wildfly:dev em sgn-web) e roda com o JDK do projeto. Com goal wildfly:dev ou wildfly:run e sem wildfly-maven-plugin no pom, informe wildflyPath: o app usa o plugin pelas coordenadas contra esse WildFly. env: variáveis de ambiente que a aplicação lê (ex.: DB_URL=jdbc:mysql://localhost:3307/app,DB_USER=app,DB_PASSWORD); chave sem valor é pedida ao dev, e chave de senha/token vai sempre sem valor. kind=wildfly-local usa wildflyPath.',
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

export interface RunEnvItem { key: string; value: string | null }

// Itens do param env da run config. value null = o dev informa na hora.
export function runEnvItems(params: ActionParam[]): RunEnvItem[] {
  return listParam(params, 'env').map((item) => {
    const separator = item.indexOf('=');
    return separator < 0
      ? { key: item, value: null }
      : { key: item.slice(0, separator).trim(), value: item.slice(separator + 1).trim() };
  });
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
