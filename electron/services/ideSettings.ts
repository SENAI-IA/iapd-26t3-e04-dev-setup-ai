// Lê configurações gravadas pelo IntelliJ para conferir passos que o dev faz à mão na IDE:
// o JDK do projeto (.idea/misc.xml + jdk.table.xml) e os servidores cadastrados (javaeeAppServers.xml).
// Somente leitura. São arquivos XML simples e estáveis; expressões regulares bastam.
import fs from 'node:fs';
import path from 'node:path';

const USER_HOME_MACRO = '$USER_HOME$';

function readText(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch {
    return null; // arquivo ainda não gravado pela IDE: tratado como "não configurado"
  }
}

function unescapeXml(value: string): string {
  return value.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function attribute(tag: string, name: string): string | null {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag);
  return match ? unescapeXml(match[1]) : null;
}

function optionValue(block: string, tagOrOption: RegExp): string | null {
  const match = tagOrOption.exec(block);
  return match ? unescapeXml(match[1]) : null;
}

// Compara caminhos como o sistema: expande $USER_HOME$, ignora barra final e segue links.
export function samePath(a: string, b: string, home: string): boolean {
  const normalize = (value: string) => {
    const resolved = path.resolve(value.replace(USER_HOME_MACRO, home));
    try {
      return fs.realpathSync(resolved);
    } catch {
      return resolved;
    }
  };
  return normalize(a) === normalize(b);
}

// Pasta do JDK escolhido em File → Project Structure → Project → SDK, ou null se não houver.
export function projectJdkHome(projectPath: string, configDir: string, home: string): string | null {
  const misc = readText(path.join(projectPath, '.idea', 'misc.xml'));
  const rootManager = misc && /<component\s+name="ProjectRootManager"[^>]*>/.exec(misc)?.[0];
  const jdkName = rootManager ? attribute(rootManager, 'project-jdk-name') : null;
  const table = jdkName ? readText(path.join(configDir, 'options', 'jdk.table.xml')) : null;
  if (!jdkName || !table) {
    return null;
  }
  for (const block of table.match(/<jdk\b[\s\S]*?<\/jdk>/g) ?? []) {
    if (optionValue(block, /<name\s+value="([^"]*)"/) === jdkName) {
      const homePath = optionValue(block, /<homePath\s+value="([^"]*)"/);
      return homePath ? homePath.replace(USER_HOME_MACRO, home) : null;
    }
  }
  return null;
}

// Nome do servidor de aplicação cadastrado na IDE com essa pasta, ou null se não houver.
export function appServerNameFor(serverPath: string, configDir: string, home: string): string | null {
  const servers = readText(path.join(configDir, 'options', 'javaeeAppServers.xml'));
  for (const block of servers?.match(/<ServerDK\b[\s\S]*?<\/ServerDK>/g) ?? []) {
    const serverHome = optionValue(block, /<option\s+name="HOME"\s+value="([^"]*)"/);
    const name = attribute(block.slice(0, block.indexOf('>') + 1), 'NAME');
    if (serverHome && name && samePath(serverHome, serverPath, home)) {
      return name;
    }
  }
  return null;
}
