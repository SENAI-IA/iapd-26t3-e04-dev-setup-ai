// Linha de comando e variáveis da run config Maven (goals, -D e env). A run config do passo 5 e o
// terminal do passo 6 usam as mesmas funções, para rodar exatamente o mesmo comando.
import fs from 'node:fs';
import path from 'node:path';
import {
  MAVEN_RUN_GOALS, WILDFLY_GOALS, WILDFLY_PLUGIN_COORDINATES, paramValue, runEnvItems, type ActionParam,
} from '../../../../shared/catalog';
import { SECRET_KEY_PATTERN, type EnvField } from '../../../../shared/execution';
import type { ProjectFacts } from '../../../../shared/project';
import { rememberSecrets } from '../../secrets';
import { readEnvValue } from './env';
import type { ExecContext } from './types';

export interface MavenInvocation {
  goals: string[];                      // ex.: ["clean", "...:dev"] ou ["wildfly:dev", "-pl", "sgn-web"]
  properties: Record<string, string>;   // viram -Dchave=valor
}

// Com o plugin no pom, roda o goal curto. Sem ele, chama o plugin pelas coordenadas e aponta para o
// WildFly local (jboss-as.home). wildfly:dev monta o WAR explodido em target/<nome>.war: o clean
// apaga o .war em arquivo que um package anterior deixou ali e faria o goal falhar.
export function mavenInvocation(params: ActionParam[], facts: ProjectFacts | null): MavenInvocation {
  const goal = paramValue(params, 'goal');
  const module = paramValue(params, 'module') || null;
  const wildflyPath = paramValue(params, 'wildflyPath');
  const hasPlugin = facts?.pom.plugins.some((p) => p.plugin === MAVEN_RUN_GOALS[goal] && p.module === module) ?? true;
  const usesCoordinates = !hasPlugin && WILDFLY_GOALS.includes(goal) && wildflyPath !== '';
  const runGoal = usesCoordinates ? `${WILDFLY_PLUGIN_COORDINATES}:${goal.split(':')[1]}` : goal;
  return {
    goals: [...(goal === 'wildfly:dev' ? ['clean'] : []), runGoal, ...(module ? ['-pl', module] : [])],
    properties: usesCoordinates ? { 'jboss-as.home': wildflyPath } : {},
  };
}

export function mavenCommandLine(invocation: MavenInvocation): string[] {
  return [...invocation.goals, ...Object.entries(invocation.properties).map(([key, value]) => `-D${key}=${value}`)];
}

const unquote = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, '$2');

// Valor que o compose do projeto dá para a chave: literal ("DB_USER: app") ou o padrão de
// "${VAR:-padrão}", trocado pelo VAR do .env quando existe. Fica no main: nunca vai para a IA.
export function composeValue(ctx: ExecContext, composeTexts: string[], key: string): string | null {
  const line = new RegExp(`^\\s*-?\\s*${key}\\s*[:=]\\s*(.+)$`, 'm');
  for (const text of composeTexts) {
    const raw = text.match(line)?.[1];
    if (raw === undefined) {
      continue;
    }
    const value = unquote(raw);
    const reference = value.match(/^\$\{(\w+)(?::?-([^}]*))?\}$/);
    if (reference) {
      return readEnvValue(ctx, reference[1]) ?? reference[2] ?? null;
    }
    return value.includes('$') ? null : value;
  }
  return null;
}

function readComposeTexts(ctx: ExecContext, facts: ProjectFacts | null): string[] {
  return (facts?.composeFiles ?? []).flatMap((f) => {
    try {
      return [fs.readFileSync(path.join(ctx.projectPath, f.name), 'utf-8')];
    } catch {
      return [];
    }
  });
}

// Valores da IA entram direto; chave sem valor (senha, por exemplo) é pedida ao dev, já preenchida
// com o .env ou o compose do projeto quando eles têm o valor.
export async function resolveRunEnv(params: ActionParam[], ctx: ExecContext, facts: ProjectFacts | null): Promise<Record<string, string>> {
  const items = runEnvItems(params);
  const resolved = Object.fromEntries(items.filter((i) => i.value !== null).map((i) => [i.key, i.value ?? '']));
  const composeTexts = readComposeTexts(ctx, facts);
  const missing: EnvField[] = items.filter((i) => i.value === null).map((i) => ({
    key: i.key,
    secret: SECRET_KEY_PATTERN.test(i.key),
    defaultValue: readEnvValue(ctx, i.key) ?? composeValue(ctx, composeTexts, i.key),
  }));
  if (missing.length === 0) {
    return resolved;
  }
  const values = await ctx.requestEnv(missing);
  rememberSecrets(missing.filter((f) => f.secret).map((f) => values[f.key] ?? ''));
  return { ...resolved, ...Object.fromEntries(missing.map((f) => [f.key, values[f.key] ?? ''])) };
}

const unescapeXml = (value: string) =>
  value.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Variáveis gravadas na run config (bloco environmentProperties): o terminal do passo 6 reaproveita.
export function readRunConfigEnv(file: string): Record<string, string> {
  let xml: string;
  try {
    xml = fs.readFileSync(file, 'utf-8');
  } catch {
    return {};
  }
  const block = xml.match(/<option name="environmentProperties">([\s\S]*?)<\/option>/)?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/<entry key="([^"]*)" value="([^"]*)" \/>/g)]
    .map((m) => [unescapeXml(m[1]), unescapeXml(m[2])]));
}

// Caminho do .run.xml no projeto, a partir do nome da run config.
export function runConfigFile(name: string): string {
  return `.run/${name.replace(/[^A-Za-z0-9 ._()-]/g, '_')}.run.xml`;
}

export const RUN_CONFIG_GITIGNORE = '.run/DevSetup*';
