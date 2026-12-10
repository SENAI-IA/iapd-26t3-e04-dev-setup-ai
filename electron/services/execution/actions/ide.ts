// Ações de build e do IntelliJ: maven.build, ide.setProjectJdk, ide.createRunConfig e manual.
import fs from 'node:fs';
import path from 'node:path';
import { paramValue, runConfigName } from '../../../../shared/catalog';
import type { PlanStep } from '../../../../shared/plan';
import { callMcpTool } from '../mcpClient';
import { runTracked, toRunResult, type ActionHandler, type ExecContext } from './types';

const BUILD_TIMEOUT_MS = 15 * 60_000;

// Comando Maven do projeto: o mvnw (via sh, não precisa ser executável) ou o mvn instalado.
export function mavenCommand(projectPath: string, useWrapper: boolean): { file: string; prefix: string[] } {
  const wrapper = path.join(projectPath, 'mvnw');
  return useWrapper && fs.existsSync(wrapper) ? { file: 'sh', prefix: [wrapper] } : { file: 'mvn', prefix: [] };
}

export const mavenBuild: ActionHandler = {
  run: async (step, ctx) => {
    const flag = (name: string) => paramValue(step.params, name) === 'true';
    const command = mavenCommand(ctx.projectPath, flag('useWrapper'));
    const jdkPath = paramValue(step.params, 'jdkPath');
    if (jdkPath && !fs.existsSync(path.join(jdkPath, 'bin', 'java'))) {
      return { ok: false, message: `JDK não encontrado em ${jdkPath}.` };
    }
    // O mvnw e o mvn usam o JAVA_HOME: trocar o JDK do build não mexe no padrão do terminal.
    const env = jdkPath
      ? { ...process.env, JAVA_HOME: jdkPath, PATH: `${path.join(jdkPath, 'bin')}${path.delimiter}${process.env.PATH ?? ''}` }
      : process.env;
    const args = ['-B', ...(flag('forceUpdate') ? ['-U'] : []), '-DskipTests', ...(flag('clean') ? ['clean'] : []), 'package'];
    return toRunResult(await runTracked(ctx, {
      file: command.file, args: [...command.prefix, ...args],
      cwd: ctx.projectPath, env, timeoutMs: BUILD_TIMEOUT_MS,
    }));
  },
};

// JDK do projeto é instrução manual no MVP: o MCP não tem tool para SDK (spec 04, DD-13).
export const ideSetProjectJdk: ActionHandler = {
  run: async (step, ctx) => {
    await ctx.requestConfirm(
      `No IntelliJ: File → Project Structure → Project → SDK → Add SDK → JDK e escolha ${paramValue(step.params, 'jdkPath')}.`,
    );
    return { ok: true };
  },
};

export const manual: ActionHandler = {
  run: async (step, ctx) => {
    await ctx.requestConfirm(paramValue(step.params, 'instruction'));
    return { ok: true };
  },
};

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Run config Maven: mesma linha de comando que o dev rodaria (ex.: wildfly:dev -pl sgn-web).
function mavenRunConfigXml(name: string, goal: string, module: string): string {
  const tokens = [goal, ...(module ? ['-pl', module] : [])];
  const goals = tokens.map((t) => `              <option value="${escapeXml(t)}" />`).join('\n');
  return `<component name="ProjectRunConfigurationManager">
  <configuration default="false" name="${escapeXml(name)}" type="MavenRunConfiguration" factoryName="Maven">
    <MavenSettings>
      <option name="myGeneralSettings" />
      <option name="myRunnerSettings" />
      <option name="myRunnerParameters">
        <MavenRunnerParameters>
          <option name="goals">
            <list>
${goals}
            </list>
          </option>
          <option name="workingDirPath" value="$PROJECT_DIR$" />
        </MavenRunnerParameters>
      </option>
    </MavenSettings>
    <method v="2" />
  </configuration>
</component>
`;
}

// WildFly local: depende do servidor cadastrado na IDE, que o MCP não cadastra (spec 05, DD-8).
function wildflyRunConfigXml(name: string, serverName: string): string {
  return `<component name="ProjectRunConfigurationManager">
  <configuration default="false" name="${escapeXml(name)}" type="#com.intellij.j2ee.web.jboss.JBossConfigurationType" factoryName="Local" APPLICATION_SERVER_NAME="${escapeXml(serverName)}">
    <method v="2" />
  </configuration>
</component>
`;
}

async function writeRunConfig(step: PlanStep, ctx: ExecContext): Promise<string> {
  const name = runConfigName(step.params);
  if (paramValue(step.params, 'kind') === 'maven') {
    return mavenRunConfigXml(name, paramValue(step.params, 'goal') || 'package', paramValue(step.params, 'module'));
  }
  const wildflyPath = paramValue(step.params, 'wildflyPath');
  const serverName = `DevSetup ${path.basename(wildflyPath)}`;
  await ctx.requestConfirm(
    `No IntelliJ: Settings → Build, Execution, Deployment → Application Servers → + → JBoss/WildFly Server → ${wildflyPath}, com o nome "${serverName}".`,
  );
  return wildflyRunConfigXml(name, serverName);
}

export const ideCreateRunConfig: ActionHandler = {
  check: async (step, ctx) => {
    const listed = await callMcpTool('get_run_configurations', { projectPath: ctx.projectPath });
    return listed.ok && listed.text.includes(runConfigName(step.params));
  },
  run: async (step, ctx) => {
    const xml = await writeRunConfig(step, ctx);
    const file = `.run/${runConfigName(step.params).replace(/[^A-Za-z0-9 ._()-]/g, '_')}.run.xml`;
    const created = await callMcpTool('create_new_file', {
      pathInProject: file, text: xml, overwrite: true, projectPath: ctx.projectPath,
    });
    if (!created.ok) {
      return { ok: false, message: created.message };
    }
    ctx.output(`Run configuration gravada em ${file}.`);
    return { ok: true };
  },
};
