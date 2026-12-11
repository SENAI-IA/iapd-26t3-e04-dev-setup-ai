// Testes do validador do plano: formato, catálogo, regras de parâmetro e coerência com os fatos.
import { describe, expect, it } from 'vitest';
import { parseJson, validateFixPlan, validatePlan, type ValidationContext } from '../../electron/services/plan/planValidation';
import { HOME, makeFacts, makeScan, params } from '../fixtures';

const ctx: ValidationContext = {
  facts: makeFacts(),
  scan: makeScan(),
  sdkmanJavaVersions: ['21.0.2-tem', '17.0.9-tem'],
  home: HOME,
};

const step = (action: string, values: Record<string, string> = {}, extra: Record<string, unknown> = {}) => ({
  action, params: params(values), title: 'Título', reason: 'Motivo', ...extra,
});

const plan = (...steps: unknown[]) => ({ steps, alreadyOk: [{ item: 'git', reason: 'instalado' }], warnings: ['aviso'] });

function errorsOf(raw: unknown): string[] {
  const result = validatePlan(raw, ctx);
  return result.ok ? [] : result.errors;
}

describe('validatePlan', () => {
  it('aceita um plano coerente com os fatos', () => {
    const result = validatePlan(plan(
      step('sdkman.install', { candidate: 'java', version: '21.0.2-tem' }),
      step('ide.setProjectJdk', { jdkPath: `${HOME}/.sdkman/candidates/java/21.0.2-tem` }),
      step('maven.build', { useWrapper: 'true', clean: 'false', jdkPath: '/usr/lib/jvm/java-17' }),
      step('env.createFromExample', { keys: 'DATABASE_URL,DB_PASSWORD' }),
      step('docker.composeUp', { file: 'docker-compose.yml', service: 'db' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', module: 'sgn-web' }),
      step('wildfly.download', { version: '27.0.1.Final' }),
      step('ide.createRunConfig', { kind: 'wildfly-local', wildflyPath: `${HOME}/dev/server/wildfly-27.0.1.Final` }),
      step('apt.update'),
    ), ctx);
    expect(result.ok).toBe(true);
    expect(result.ok && result.plan.steps).toHaveLength(9);
  });

  it('recusa resposta fora do schema', () => {
    expect(errorsOf(null)).toEqual(['a resposta não segue o schema (steps, alreadyOk, warnings)']);
    expect(errorsOf({ steps: [], alreadyOk: [{ item: 1 }], warnings: [] })).toHaveLength(1);
  });

  it('recusa ação fora do catálogo e passo malformado', () => {
    expect(errorsOf(plan(step('rm.rf')))).toEqual(['passo 1: ação "rm.rf" não existe no catálogo']);
    expect(errorsOf(plan({ action: 'apt.update' }))).toEqual(['passo 1: formato inválido']);
  });

  it('valida cada tipo de regra de parâmetro', () => {
    const errors = errorsOf(plan(
      step('apt.install', { package: 'nmap' }),
      step('sdkman.install', { candidate: 'maven', version: '../x' }),
      step('manual', { instruction: 'x'.repeat(301) }),
      step('maven.build', { useWrapper: 'sim' }),
      step('env.updateValues', { keys: ' , ' }),
      step('service.start', {}),
      step('apt.update', { extra: '1' }),
    ));
    expect(errors).toEqual([
      'passo 1: valor "nmap" não permitido para package',
      'passo 2: formato inválido para version: "../x"',
      'passo 3: instruction passa de 300 caracteres',
      'passo 4: useWrapper deve ser true ou false',
      'passo 5: keys vazio',
      'passo 6: falta o parâmetro service',
      'passo 7: parâmetro desconhecido "extra"',
    ]);
  });

  it('confere o contexto: chaves do .env, JDK, compose, SDKMAN e run config', () => {
    const errors = errorsOf(plan(
      step('env.createFromExample', { keys: 'SECRET_X' }),
      step('ide.setProjectJdk', { jdkPath: '/opt/jdk-99' }),
      step('maven.build', { useWrapper: 'true', jdkPath: '/opt/jdk-99' }),
      step('docker.composeUp', { file: 'outro.yml' }),
      step('sdkman.install', { candidate: 'java', version: '99.0.0-tem' }),
      step('ide.createRunConfig', { kind: 'wildfly-local', wildflyPath: '/opt/wildfly' }),
      step('ide.createRunConfig', { kind: 'maven', module: 'sgn-web' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', module: 'inexistente' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'spring-boot:run' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'package' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev' }),
      step('docker.composeUp', { file: 'docker-compose.yml', publish: '3307:3306' }),
    ));
    expect(errors).toEqual([
      'passo 1: chaves fora do .env.example: SECRET_X',
      'passo 2: JDK "/opt/jdk-99" não existe na varredura nem é instalado antes',
      'passo 3: JDK "/opt/jdk-99" não existe na varredura nem é instalado antes',
      'passo 4: compose "outro.yml" não está entre os arquivos do projeto',
      'passo 5: versão "99.0.0-tem" não existe no SDKMAN',
      'passo 6: WildFly "/opt/wildfly" não existe na varredura nem é baixado antes',
      'passo 7: run config maven precisa de goal que sobe a aplicação: wildfly:dev, wildfly:run, spring-boot:run',
      'passo 8: módulo "inexistente" não existe no pom.xml',
      'passo 9: goal spring-boot:run exige spring-boot-maven-plugin no módulo raiz',
      'passo 10: valor "package" não permitido para goal',
      'passo 10: run config maven precisa de goal que sobe a aplicação: wildfly:dev, wildfly:run, spring-boot:run',
      'passo 11: goal wildfly:dev exige wildfly-maven-plugin no módulo raiz (ou informe wildflyPath de um WildFly local)',
      'passo 12: publish exige service (a porta é de um serviço só)',
    ]);
  });

  it('modo local: wildfly:dev sem plugin vale com um WildFly baixado antes, e senha nunca vem com valor', () => {
    const wildflyPath = `${HOME}/dev/server/wildfly-42.0.1.Final`;
    const local = (env: string) => plan(
      step('wildfly.download', { version: '42.0.1.Final' }),
      step('docker.composeUp', { file: 'docker-compose.yml', service: 'db', publish: '3307:3306' }),
      step('ide.createRunConfig', { kind: 'maven', goal: 'wildfly:dev', wildflyPath, env }),
    );
    expect(validatePlan(local('DB_URL=jdbc:mysql://localhost:3307/app,DB_USER=app,DB_PASSWORD'), ctx).ok).toBe(true);
    expect(errorsOf(local('DB_PASSWORD=segredo,1X=y'))).toEqual([
      'passo 3: env DB_PASSWORD é segredo: mande só a chave, sem valor',
      'passo 3: item de env inválido: "1X=y"',
    ]);
  });

  it('aceita qualquer versão do SDKMAN quando a lista não foi conferida', () => {
    const result = validatePlan(plan(step('sdkman.install', { candidate: 'java', version: '99.0.0-tem' })), { ...ctx, sdkmanJavaVersions: null });
    expect(result.ok).toBe(true);
  });

  it('recusa título ou justificativa longos', () => {
    expect(errorsOf(plan(step('apt.update', {}, { title: 'x'.repeat(121) })))).toEqual(['passo 1: título ou justificativa longos demais']);
  });
});

describe('validateFixPlan', () => {
  it('exige diagnosis e repassa os erros do plano', () => {
    expect(validateFixPlan(plan(), ctx)).toEqual({ ok: false, errors: ['a resposta não tem o campo diagnosis'] });
    expect(validateFixPlan({ ...plan(step('x')), diagnosis: 'd' }, ctx).ok).toBe(false);
    const ok = validateFixPlan({ ...plan(), diagnosis: 'Falta o JDK' }, ctx);
    expect(ok.ok && ok.plan.diagnosis).toBe('Falta o JDK');
  });
});

describe('parseJson', () => {
  it('devolve null para texto que não é JSON', () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseJson('não é json')).toBeNull();
  });
});
