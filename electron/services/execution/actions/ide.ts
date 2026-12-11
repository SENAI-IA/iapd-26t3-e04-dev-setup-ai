// Ações de build e do IntelliJ: maven.build, ide.setProjectJdk, ide.createRunConfig e manual.
import fs from 'node:fs';
import path from 'node:path';
import { paramValue, runConfigName } from '../../../../shared/catalog';
import type { PlanStep } from '../../../../shared/plan';
import { getLastIdeCheck } from '../../ide';
import { appServerNameFor, projectJdkHome, samePath } from '../../ideSettings';
import { getLastFacts } from '../../plan/facts';
import { callMcpTool } from '../mcpClient';
import { ensureGitignored } from './env';
import { mavenInvocation, resolveRunEnv, RUN_CONFIG_GITIGNORE, runConfigFile, type MavenInvocation } from './mavenRun';
import { runTracked, toRunResult, type ActionHandler, type ExecContext } from './types';

const BUILD_TIMEOUT_MS = 15 * 60_000;
// O IntelliJ grava as configurações no disco um pouco depois do OK (ao salvar ou trocar de janela).
export const SETTINGS_WAIT_MS = 10_000;
const SETTINGS_POLL_MS = 500;
const NO_CONFIG_DIR = 'Pasta de configuração do IntelliJ desconhecida. Volte ao passo 2 e verifique de novo.';

// Repete a leitura até achar o valor ou o tempo acabar.
async function waitFor<T>(read: () => T | null): Promise<T | null> {
  const deadline = Date.now() + SETTINGS_WAIT_MS;
  for (;;) {
    const value = read();
    if (value !== null || Date.now() >= deadline) {
      return value;
    }
    await new Promise((resolve) => setTimeout(resolve, SETTINGS_POLL_MS));
  }
}

const configDir = () => getLastIdeCheck()?.configDir ?? null;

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

// O JDK do projeto já é o pedido? Lido de .idea/misc.xml e do jdk.table.xml da IDE.
function hasProjectJdk(jdkPath: string, ctx: ExecContext): boolean {
  const dir = configDir();
  const current = dir ? projectJdkHome(ctx.projectPath, dir, ctx.home) : null;
  return current !== null && samePath(current, jdkPath, ctx.home);
}

// JDK do projeto é instrução manual no MVP: o MCP não tem tool para SDK (spec 04, DD-13).
// Depois do "Feito", o app confere na configuração da IDE se o dev realmente escolheu o JDK.
export const ideSetProjectJdk: ActionHandler = {
  check: async (step, ctx) => hasProjectJdk(paramValue(step.params, 'jdkPath'), ctx),
  run: async (step, ctx) => {
    const jdkPath = paramValue(step.params, 'jdkPath');
    if (!configDir()) {
      return { ok: false, message: NO_CONFIG_DIR };
    }
    await ctx.requestConfirm(
      `No IntelliJ: File → Project Structure → Project → SDK → Add SDK → JDK e escolha ${jdkPath}.`,
    );
    ctx.output('Conferindo o JDK do projeto na configuração do IntelliJ...');
    if (await waitFor(() => (hasProjectJdk(jdkPath, ctx) ? true : null))) {
      return { ok: true };
    }
    return { ok: false, message: `O JDK do projeto no IntelliJ ainda não é ${jdkPath}. Confira em Project Structure, clique em OK e reexecute.` };
  },
};

export const manual: ActionHandler = {
  run: async (step, ctx) => {
    await ctx.requestConfirm(paramValue(step.params, 'instruction'));
    return { ok: true };
  },
};

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const xmlMap = (entries: Record<string, string>, indent: string) => {
  const lines = Object.entries(entries).map(([key, value]) => `${indent}  <entry key="${escapeXml(key)}" value="${escapeXml(value)}" />`);
  return lines.length ? `<map>\n${lines.join('\n')}\n${indent}</map>` : '<map />';
};

// Run config Maven: mesma linha de comando que o dev rodaria (ex.: wildfly:dev -pl sgn-web), com o
// JDK do projeto e as variáveis de ambiente que a aplicação lê.
function mavenRunConfigXml(name: string, invocation: MavenInvocation, env: Record<string, string>): string {
  const goals = invocation.goals.map((t) => `              <option value="${escapeXml(t)}" />`).join('\n');
  return `<component name="ProjectRunConfigurationManager">
  <configuration default="false" name="${escapeXml(name)}" type="MavenRunConfiguration" factoryName="Maven">
    <MavenSettings>
      <option name="myGeneralSettings" />
      <option name="myRunnerSettings">
        <MavenRunnerSettings>
          <option name="environmentProperties">
            ${xmlMap(env, '            ')}
          </option>
          <option name="jreName" value="#USE_PROJECT_JDK" />
          <option name="mavenProperties">
            ${xmlMap(invocation.properties, '            ')}
          </option>
          <option name="passParentEnv" value="true" />
          <option name="skipTests" value="true" />
        </MavenRunnerSettings>
      </option>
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

// Servidor WildFly cadastrado na IDE: reaproveita um já existente com a mesma pasta; senão pede
// ao dev e confere no javaeeAppServers.xml. A run config usa o nome real do cadastro.
async function registeredServerName(wildflyPath: string, ctx: ExecContext): Promise<string | null> {
  const dir = configDir();
  if (!dir) {
    return null;
  }
  const existing = appServerNameFor(wildflyPath, dir, ctx.home);
  if (existing) {
    ctx.output(`Servidor "${existing}" já cadastrado no IntelliJ.`);
    return existing;
  }
  await ctx.requestConfirm(
    `No IntelliJ: Settings → Build, Execution, Deployment → Application Servers → + → JBoss/WildFly Server → ${wildflyPath}, com o nome "DevSetup ${path.basename(wildflyPath)}".`,
  );
  ctx.output('Conferindo o servidor na configuração do IntelliJ...');
  return waitFor(() => appServerNameFor(wildflyPath, dir, ctx.home));
}

type RunConfigXml = { ok: true; xml: string } | { ok: false; message: string };

async function buildMavenRunConfig(step: PlanStep, ctx: ExecContext): Promise<RunConfigXml> {
  const facts = getLastFacts();
  const env = await resolveRunEnv(step.params, ctx, facts);
  // O .run.xml guarda os valores (inclusive a senha): fica fora do Git do projeto.
  if (Object.keys(env).length > 0) {
    ensureGitignored(ctx, RUN_CONFIG_GITIGNORE);
  }
  return { ok: true, xml: mavenRunConfigXml(runConfigName(step.params), mavenInvocation(step.params, facts), env) };
}

async function buildRunConfig(step: PlanStep, ctx: ExecContext): Promise<RunConfigXml> {
  const name = runConfigName(step.params);
  if (paramValue(step.params, 'kind') === 'maven') {
    return buildMavenRunConfig(step, ctx);
  }
  const wildflyPath = paramValue(step.params, 'wildflyPath');
  if (!configDir()) {
    return { ok: false, message: NO_CONFIG_DIR };
  }
  const serverName = await registeredServerName(wildflyPath, ctx);
  if (!serverName) {
    return { ok: false, message: `Nenhum servidor com a pasta ${wildflyPath} foi cadastrado no IntelliJ. Cadastre em Application Servers, clique em OK e reexecute.` };
  }
  return { ok: true, xml: wildflyRunConfigXml(name, serverName) };
}

export const ideCreateRunConfig: ActionHandler = {
  check: async (step, ctx) => {
    const listed = await callMcpTool('get_run_configurations', { projectPath: ctx.projectPath });
    return listed.ok && listed.text.includes(runConfigName(step.params));
  },
  run: async (step, ctx) => {
    const built = await buildRunConfig(step, ctx);
    if (!built.ok) {
      return built;
    }
    const xml = built.xml;
    const file = runConfigFile(runConfigName(step.params));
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
