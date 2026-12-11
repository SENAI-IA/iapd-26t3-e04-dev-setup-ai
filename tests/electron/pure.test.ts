// Testes de funções puras do main: máscara de segredos, type guards, leitura do log e regras de "subiu".
import { describe, expect, it } from 'vitest';
import { buildLogExcerpt } from '../../electron/services/fix/logExcerpt';
import { invalidInput, isId, isIdList, isStringRecord } from '../../electron/ipc/inputValidation';
import { candidatePorts, composeFileName, parseComposePs } from '../../electron/services/run/compose';
import { applicationUrl, BUILD_ONLY_MESSAGE, emptyReadiness, feedLine, probeDecision } from '../../electron/services/run/readiness';
import { maskSecrets, maskSecretsCounting, rememberSecrets } from '../../electron/services/secrets';
import { isIdeCheckResult, isProjectReaderOutput, isScanResult } from '../../electron/services/validation';
import { buildPlanSteps } from '../../electron/services/plan/planBuilder';
import { parseSdkList, versionsForMajor } from '../../electron/services/plan/sdkmanVersions';
import { errorFromStatus, failure, isAbort } from '../../electron/services/ai/errors';
import { makeFacts, makeIde, makeScan, makeStep, params } from '../fixtures';

describe('secrets', () => {
  it('mascara padrões de senha e credencial em URL', () => {
    const result = maskSecretsCounting('password=abc123 e postgres://user:pw@host/db');
    expect(result.text).toBe('password=<mascarado> e postgres://<mascarado>@host/db');
    expect(result.count).toBe(2);
  });

  it('mascara valores lembrados da sessão, ignorando os curtos', () => {
    rememberSecrets(['minhaSenhaForte', 'ab']);
    expect(maskSecrets('login com minhaSenhaForte ab')).toBe('login com <mascarado> ab');
  });
});

describe('validation (contratos dos scripts Python)', () => {
  it('aceita e recusa resultado da varredura', () => {
    expect(isScanResult(makeScan())).toBe(true);
    expect(isScanResult({ ...makeScan(), schemaVersion: 2 })).toBe(false);
    expect(isScanResult({ ...makeScan(), ports: { 5432: true } })).toBe(false);
    expect(isScanResult([])).toBe(false);
  });

  it('aceita e recusa verificação do IntelliJ', () => {
    expect(isIdeCheckResult(makeIde())).toBe(true);
    expect(isIdeCheckResult(makeIde({ installed: null }))).toBe(true);
    expect(isIdeCheckResult({ ...makeIde(), mcp: 'outro' })).toBe(false);
  });

  it('aceita e recusa leitura do projeto', () => {
    const output = { facts: makeFacts(), localDefaults: { databaseUrl: null } };
    expect(isProjectReaderOutput(output)).toBe(true);
    expect(isProjectReaderOutput({ ...output, facts: makeFacts({ readme: null }) })).toBe(true);
    expect(isProjectReaderOutput({ facts: { ...makeFacts(), envExampleKeys: [1] }, localDefaults: {} })).toBe(false);
    expect(isProjectReaderOutput({ facts: makeFacts() })).toBe(false);
  });
});

describe('inputValidation', () => {
  it('valida ids, listas e registros vindos do renderer', () => {
    expect(isId('setup-1')).toBe(true);
    expect(isId('../x')).toBe(false);
    expect(isId('')).toBe(false);
    expect(isIdList(['a', 'b'])).toBe(true);
    expect(isIdList('a')).toBe(false);
    expect(isStringRecord({ DB_USER: 'x' })).toBe(true);
    expect(isStringRecord({ 'bad key': 'x' })).toBe(false);
    expect(isStringRecord(['x'])).toBe(false);
    expect(invalidInput.ok).toBe(false);
  });
});

describe('buildLogExcerpt', () => {
  it('guarda blocos de erro com contexto e as últimas linhas, mascarando segredos', () => {
    const lines = Array.from({ length: 200 }, (_, i) => `linha ${i}`);
    lines[10] = 'ERROR falhou password=x1y2';
    const excerpt = buildLogExcerpt(lines);
    expect(excerpt).toContain('linha 8');
    expect(excerpt).toContain('ERROR falhou password=<mascarado>');
    expect(excerpt).toContain('linha 20');
    expect(excerpt).not.toContain('linha 50');
    expect(excerpt[excerpt.length - 1]).toBe('linha 199');
  });
});

describe('readiness', () => {
  it('detecta WildFly no ar, porta e contexto da aplicação', () => {
    const state = emptyReadiness();
    feedLine(state, 'Undertow HTTP listener default listening on 127.0.0.1:8180', 1);
    feedLine(state, "WFLYUT0021: Registered web context: '/wildfly-services'", 2);
    feedLine(state, "WFLYUT0021: Registered web context: '/sgn'", 3);
    feedLine(state, 'WFLYSRV0025: WildFly started', 4);
    expect(state.startedAt).toBe(4);
    expect(applicationUrl(state)).toBe('http://localhost:8180/sgn');
  });

  it('registra falha, saída do processo e usa porta padrão', () => {
    const state = emptyReadiness();
    feedLine(state, 'BUILD FAILURE', 1);
    feedLine(state, 'APPLICATION FAILED TO START', 2);
    feedLine(state, 'Process finished with exit code 1', 3);
    expect(state.failure).toBe('O build Maven falhou.');
    expect(state.exitCode).toBe(1);
    expect(applicationUrl(state)).toBe('http://localhost:8080/');
  });

  it('entende Spring Boot', () => {
    const state = emptyReadiness();
    feedLine(state, "Tomcat started on port 9000 (http) with context path '/api'", 1);
    feedLine(state, 'Started App in 3.2 seconds', 2);
    expect(applicationUrl(state)).toBe('http://localhost:9000/api');
  });

  it('BUILD SUCCESS sem servidor é goal que só compila; depois do servidor, é só o fim dele', () => {
    const buildOnly = emptyReadiness();
    feedLine(buildOnly, '[INFO] BUILD SUCCESS', 1);
    expect(buildOnly.failure).toBe(BUILD_ONLY_MESSAGE);
    const server = emptyReadiness();
    feedLine(server, 'WFLYSRV0025: WildFly started', 1);
    feedLine(server, '[INFO] BUILD SUCCESS', 2);
    expect(server.failure).toBeNull();
  });

  it('aplicação na raiz conta como contexto; deploy que falhou é falha', () => {
    const state = emptyReadiness();
    feedLine(state, "WFLYUT0021: Registered web context: '/' for server 'default-server'", 1);
    expect(state.contexts).toEqual(['/']);
    feedLine(state, 'WFLYSRV0021: Deploy of deployment "app.war" was rolled back', 2);
    expect(state.failure).toBe('A implantação da aplicação no WildFly falhou.');
  });

  it('probeDecision: testa com contexto; WildFly vazio depois da espera não é aplicação no ar', () => {
    const state = emptyReadiness();
    expect(probeDecision(state, 0, 60)).toBe('wait');
    feedLine(state, 'WFLYSRV0025: WildFly started', 100);
    expect(probeDecision(state, 150, 60)).toBe('wait');
    expect(probeDecision(state, 200, 60)).toBe('no-deployment');
    feedLine(state, "WFLYUT0021: Registered web context: '/app'", 210);
    expect(probeDecision(state, 210, 60)).toBe('probe');
    const spring = emptyReadiness();
    feedLine(spring, 'Started App in 3.2 seconds', 100);
    expect(probeDecision(spring, 200, 60)).toBe('probe');
  });
});

describe('compose (funções puras)', () => {
  it('lê as duas saídas do docker compose ps', () => {
    const lines = [
      JSON.stringify({ Service: 'app', State: 'running', ExitCode: 0, Publishers: [{ PublishedPort: 8080, Protocol: 'tcp' }, { PublishedPort: 8080 }] }),
      'aviso qualquer',
      JSON.stringify([{ Name: 'db', State: 'running', Publishers: [{ PublishedPort: 5432, Protocol: 'tcp' }] }, { Service: 'job', State: 'exited', ExitCode: 2 }]),
    ].join('\n');
    const containers = parseComposePs(lines);
    expect(containers).toEqual([
      { service: 'app', state: 'running', exitCode: 0, ports: [8080] },
      { service: 'db', state: 'running', exitCode: 0, ports: [5432] },
      { service: 'job', state: 'exited', exitCode: 2, ports: [] },
    ]);
    expect(candidatePorts(containers)).toEqual([{ service: 'app', port: 8080 }]);
  });

  it('aceita só nome de arquivo simples', () => {
    expect(composeFileName(makeStep('c', 'docker.composeUp', { file: 'docker-compose.yml' }))).toBe('docker-compose.yml');
    expect(composeFileName(makeStep('c', 'docker.composeUp', { file: '../x.yml' }))).toBeNull();
    expect(composeFileName(undefined)).toBeNull();
  });
});

describe('planBuilder', () => {
  it('pega risco, sudo e verificação do catálogo', () => {
    const [built] = buildPlanSteps([{ action: 'apt.install', params: params({ package: 'git' }), title: 't', reason: 'r' }], 'setup');
    expect(built).toMatchObject({ id: 'setup-1', requiresSudo: true, risk: 'medio', verification: 'dpkg mostra git instalado', enabled: true });
  });
});

describe('sdkmanVersions', () => {
  it('extrai identificadores da tabela do SDKMAN', () => {
    const output = [
      ' Vendor | Use | Version | Dist | Status | Identifier',
      ' Temurin |  | 21.0.2 | tem |  | 21.0.2-tem',
      '         |  | 17.0.9 | tem |  | 17.0.9-tem',
      '         |  | 21.0.2 | tem |  | 21.0.2-tem',
    ].join('\n');
    expect(parseSdkList(output)).toEqual(['21.0.2-tem', '17.0.9-tem']);
  });

  it('filtra pela versão principal do projeto', () => {
    expect(versionsForMajor(['21.0.2-tem', '17.0.9-tem'], '21')).toEqual(['21.0.2-tem']);
    expect(versionsForMajor(['21.0.2-tem', '17.0.9-tem'], null)).toHaveLength(2);
  });
});

describe('ai/errors', () => {
  it('traduz status HTTP e abort', () => {
    expect([401, 403, 429, 500, 400].map(errorFromStatus)).toEqual(['auth', 'auth', 'quota', 'server', 'invalid-response']);
    expect(failure('auth')).toMatchObject({ ok: false, error: 'auth' });
    const abort = new Error('x');
    abort.name = 'AbortError';
    expect(isAbort(abort)).toBe(true);
    expect(isAbort('x')).toBe(false);
  });
});
