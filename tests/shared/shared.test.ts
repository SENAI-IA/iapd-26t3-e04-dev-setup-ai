// Testes do contrato compartilhado: catálogo, dependências do plano, lista de passos e base do plano.
import { describe, expect, it } from 'vitest';
import {
  CATALOG, MAVEN_ARTIFACT_PATTERN, describeVerification, listParam, paramValue, runConfigName, runEnvItems,
} from '../../shared/catalog';
import { planBasis } from '../../shared/plan';
import { findDependencyWarnings } from '../../shared/planDependencies';
import { withInsertedSteps } from '../../shared/stepList';
import { makeStep, params } from '../fixtures';

describe('catalog', () => {
  it('lê parâmetro sem espaços e devolve vazio quando ausente', () => {
    const list = params({ version: ' 21 ' });
    expect(paramValue(list, 'version')).toBe('21');
    expect(paramValue(list, 'outro')).toBe('');
  });

  it('separa lista por vírgula ignorando itens vazios', () => {
    expect(listParam(params({ keys: 'A, B,,C ' }), 'keys')).toEqual(['A', 'B', 'C']);
  });

  it('lê as variáveis da run config: valor depois do primeiro "=", sem valor = o dev informa', () => {
    expect(runEnvItems(params({ env: 'DB_URL=jdbc:mysql://h:3307/a?x=1, DB_PASSWORD' }))).toEqual([
      { key: 'DB_URL', value: 'jdbc:mysql://h:3307/a?x=1' },
      { key: 'DB_PASSWORD', value: null },
    ]);
  });

  it('troca {param} pelo valor no texto de verificação', () => {
    const text = describeVerification('sdkman.install', params({ candidate: 'java', version: '21.0.2-tem' }));
    expect(text).toBe('Pasta ~/.sdkman/candidates/java/21.0.2-tem existe');
  });

  it('monta nome determinístico da run config', () => {
    expect(runConfigName(params({ kind: 'wildfly-local' }))).toBe('DevSetup - WildFly local');
    expect(runConfigName(params({ kind: 'maven', goal: 'wildfly:dev', module: 'sgn-web' }))).toBe('DevSetup - wildfly:dev (sgn-web)');
    expect(runConfigName(params({ kind: 'maven' }))).toBe('DevSetup - package');
  });

  it('padrão de artefato Maven recusa caminho com ".."', () => {
    expect(MAVEN_ARTIFACT_PATTERN.test('org.apache:commons-lang3')).toBe(true);
    expect(MAVEN_ARTIFACT_PATTERN.test('..:x')).toBe(false);
    expect(MAVEN_ARTIFACT_PATTERN.test('org..x:y')).toBe(false);
  });

  it('toda ação do catálogo tem rótulo e descrição', () => {
    Object.values(CATALOG).forEach((entry) => {
      expect(entry.label).not.toBe('');
      expect(entry.description).not.toBe('');
    });
  });
});

describe('planBasis', () => {
  it('junta projeto, IDE e data da varredura', () => {
    expect(planBasis('/p', '/p', 't')).toBe('/p|/p|t');
  });
});

describe('findDependencyWarnings', () => {
  it('avisa quando o JDK usado vem de um passo desmarcado', () => {
    const steps = [
      makeStep('s1', 'sdkman.install', { candidate: 'java', version: '21.0.2-tem' }, false),
      makeStep('s2', 'ide.setProjectJdk', { jdkPath: '/home/dev/.sdkman/candidates/java/21.0.2-tem' }),
    ];
    expect(findDependencyWarnings(steps)).toEqual({ s2: 'Depende de um passo desmarcado: "Passo s1".' });
  });

  it('cobre WildFly, Docker e serviços', () => {
    const steps = [
      makeStep('w', 'wildfly.download', { version: '26.1.3.Final' }, false),
      makeStep('d', 'apt.install', { package: 'docker.io' }, false),
      makeStep('pg', 'apt.install', { package: 'postgresql' }, false),
      makeStep('rc', 'ide.createRunConfig', { kind: 'wildfly-local', wildflyPath: '/x/wildfly-26.1.3.Final' }),
      makeStep('grp', 'docker.addUserToGroup'),
      makeStep('up', 'docker.composeUp', { file: 'docker-compose.yml' }),
      makeStep('sd', 'service.start', { service: 'docker' }),
      makeStep('sp', 'service.stop', { service: 'postgresql' }),
      makeStep('mb', 'maven.build', { useWrapper: 'true' }),
      makeStep('ok', 'manual', { instruction: 'x' }),
    ];
    expect(Object.keys(findDependencyWarnings(steps)).sort()).toEqual(['grp', 'rc', 'sd', 'sp', 'up']);
  });

  it('não avisa quando tudo está marcado', () => {
    const steps = [
      makeStep('s1', 'sdkman.install', { candidate: 'java', version: '21' }),
      makeStep('s2', 'maven.build', { useWrapper: 'true', jdkPath: '/h/.sdkman/candidates/java/21' }),
    ];
    expect(findDependencyWarnings(steps)).toEqual({});
  });
});

describe('withInsertedSteps', () => {
  it('insere correções antes do passo que falhou, inclusive correções de correções', () => {
    const steps = [makeStep('a', 'manual'), makeStep('b', 'manual')];
    const fix1 = makeStep('f1', 'manual');
    const fix2 = makeStep('f2', 'manual');
    const result = withInsertedSteps(steps, [
      { beforeStepId: 'b', steps: [fix1] },
      { beforeStepId: 'f1', steps: [fix2] },
    ]);
    expect(result.map((s) => s.id)).toEqual(['a', 'f2', 'f1', 'b']);
  });
});
