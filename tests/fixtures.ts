// Dados de exemplo usados pelos testes: varredura, verificação do IntelliJ, fatos do projeto e passos de plano.
import { CATALOG, describeVerification, type ActionParam, type ActionType } from '../shared/catalog';
import type { IdeCheckResult } from '../shared/ide';
import type { PlanStep } from '../shared/plan';
import type { ProjectFacts } from '../shared/project';
import type { ScanResult } from '../shared/scan';

export const HOME = '/home/dev';
export const PROJECT_PATH = '/home/dev/projeto';

export function makeScan(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    schemaVersion: 1,
    collectedAt: '2026-01-01T10:00:00Z',
    os: { distro: 'Ubuntu', version: '24.04', idLike: ['debian'], arch: 'x86_64', apt: true, sudoGroup: true },
    jdks: [{ version: '17.0.2', path: '/usr/lib/jvm/java-17', source: 'system', active: true }],
    tools: {
      maven: { version: '3.9.6', path: '/usr/bin/mvn' },
      git: { version: '2.43', path: '/usr/bin/git' },
      docker: { version: null, path: null },
      dockerCompose: { version: null, path: null },
      psql: { version: null, path: null },
      sdkman: { version: '5.18', path: `${HOME}/.sdkman` },
    },
    wildflys: [{ version: '26.1.3.Final', name: 'wildfly-26.1.3.Final', path: `${HOME}/dev/server/wildfly-26.1.3.Final` }],
    postgres: [{ version: '16', port: 5432, online: true }],
    docker: { running: false, userHasAccess: null },
    ports: { 3306: false, 5432: true, 8080: false, 9990: false },
    errors: [],
    ...overrides,
  };
}

export function makeIde(overrides: Partial<IdeCheckResult> = {}): IdeCheckResult {
  return {
    projectPath: PROJECT_PATH,
    installed: { version: '2025.2', edition: 'ultimate', path: '/opt/idea', launcher: '/opt/idea/bin/idea', source: 'manual' },
    others: [],
    supportsMcp: true,
    running: true,
    projectOpen: true,
    mcp: 'active',
    mcpUrl: 'http://127.0.0.1:64342/sse',
    configDir: `${HOME}/.config/JetBrains/IntelliJIdea2025.2`,
    ...overrides,
  };
}

export function makeFacts(overrides: Partial<ProjectFacts> = {}): ProjectFacts {
  return {
    projectPath: PROJECT_PATH,
    pom: {
      found: true, packaging: 'pom', modules: ['sgn-web', 'sgn-core'], javaVersion: '21',
      wildflyVersion: null, usesPostgres: true,
      plugins: [{ module: 'sgn-web', plugin: 'wildfly-maven-plugin' }],
    },
    sdkmanrc: { java: '21.0.2-tem' },
    mavenWrapper: { present: true, mavenVersion: '3.9.6' },
    composeFiles: [{ name: 'docker-compose.yml', excerpt: 'POSTGRES_PASSWORD: segredo123' }],
    standaloneFiles: [],
    envExampleKeys: ['DATABASE_URL', 'DB_PASSWORD'],
    readme: { name: 'README.md', excerpt: 'Rode mvn package. password=abc123', truncated: false },
    missing: [],
    ...overrides,
  };
}

export function params(values: Record<string, string>): ActionParam[] {
  return Object.entries(values).map(([name, value]) => ({ name, value }));
}

export function makeStep(id: string, action: ActionType, values: Record<string, string> = {}, enabled = true): PlanStep {
  const stepParams = params(values);
  return {
    id, action, params: stepParams, title: `Passo ${id}`, reason: 'motivo',
    requiresSudo: CATALOG[action].requiresSudo, risk: CATALOG[action].risk,
    verification: describeVerification(action, stepParams), enabled,
  };
}
