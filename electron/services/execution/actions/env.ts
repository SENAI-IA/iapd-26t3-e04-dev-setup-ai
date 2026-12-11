// Ações do .env: criar a partir do .env.example e atualizar valores (correção de credencial).
// Valores só vão para o .env do projeto (permissão 600) e para a máscara em memória.
import fs from 'node:fs';
import path from 'node:path';
import { listParam } from '../../../../shared/catalog';
import { SECRET_KEY_PATTERN, type EnvField } from '../../../../shared/execution';
import type { PlanStep } from '../../../../shared/plan';
import { getLocalDefaults } from '../../plan/facts';
import { rememberSecrets } from '../../secrets';
import type { ActionHandler, ExecContext } from './types';

const ENV_FILE = '.env';
const GITIGNORE_FILE = '.gitignore';
const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const envPath = (ctx: ExecContext) => path.join(ctx.projectPath, ENV_FILE);

function readEnvLines(ctx: ExecContext): string[] {
  try {
    const text = fs.readFileSync(envPath(ctx), 'utf-8').replace(/\n+$/, '');
    return text ? text.split('\n') : [];
  } catch {
    return [];
  }
}

const keyOf = (line: string) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1] ?? null;

// Valor de uma chave no .env do projeto, desfazendo as aspas que formatValue põe.
export function readEnvValue(ctx: ExecContext, key: string): string | null {
  const line = readEnvLines(ctx).find((l) => keyOf(l) === key);
  if (line === undefined) {
    return null;
  }
  const raw = line.slice(line.indexOf('=') + 1).trim();
  return /^".*"$/.test(raw) ? raw.slice(1, -1).replace(/\\(["\\])/g, '$1') : raw;
}

function formatValue(value: string): string {
  return /[\s#"']/.test(value) ? `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : value;
}

function writeEnv(ctx: ExecContext, lines: string[]): void {
  fs.writeFileSync(envPath(ctx), `${lines.join('\n').replace(/\n+$/, '')}\n`, { mode: 0o600 });
  fs.chmodSync(envPath(ctx), 0o600);
}

// Entrada exata do .gitignore, com ou sem "/" na frente (ex.: ".env" ou ".run/DevSetup*").
function isGitignored(ctx: ExecContext, entry: string): boolean {
  try {
    return fs.readFileSync(path.join(ctx.projectPath, GITIGNORE_FILE), 'utf-8')
      .split('\n').some((line) => line.trim().replace(/^\//, '').split(/\s/)[0] === entry);
  } catch {
    return false;
  }
}

// Arquivo com credencial local nunca vai para o Git do projeto.
export function ensureGitignored(ctx: ExecContext, entry: string): void {
  if (isGitignored(ctx, entry)) {
    return;
  }
  fs.appendFileSync(path.join(ctx.projectPath, GITIGNORE_FILE), `\n# Credenciais locais (DevSetup AI)\n${entry}\n`);
  ctx.output(`Aviso: ${entry} foi adicionado ao .gitignore do projeto.`);
}

function fieldsFor(step: PlanStep, withDefaults: boolean): EnvField[] {
  const defaults = getLocalDefaults();
  return listParam(step.params, 'keys').filter((key) => KEY_PATTERN.test(key)).map((key) => ({
    key,
    secret: SECRET_KEY_PATTERN.test(key),
    defaultValue: withDefaults && key === 'DATABASE_URL' ? defaults.databaseUrl : null,
  }));
}

function remember(fields: EnvField[], values: Record<string, string>): void {
  rememberSecrets(fields.filter((f) => f.secret).map((f) => values[f.key] ?? ''));
}

const hasAllKeys = (step: PlanStep, ctx: ExecContext) => {
  const present = new Set(readEnvLines(ctx).map(keyOf));
  return listParam(step.params, 'keys').every((key) => present.has(key));
};

export const envCreateFromExample: ActionHandler = {
  check: async (step, ctx) => hasAllKeys(step, ctx) && isGitignored(ctx, ENV_FILE),
  run: async (step, ctx) => {
    const lines = readEnvLines(ctx);
    const present = new Set(lines.map(keyOf));
    const missing = fieldsFor(step, true).filter((f) => !present.has(f.key));
    if (missing.length > 0) {
      const values = await ctx.requestEnv(missing);
      remember(missing, values);
      writeEnv(ctx, [...lines, ...missing.map((f) => `${f.key}=${formatValue(values[f.key] ?? '')}`)]);
      ctx.output(`.env atualizado com ${missing.length} chave(s).`);
    }
    ensureGitignored(ctx, ENV_FILE);
    return { ok: true };
  },
};

export const envUpdateValues: ActionHandler = {
  check: async (step, ctx) => hasAllKeys(step, ctx),
  preCheck: false,
  run: async (step, ctx) => {
    const fields = fieldsFor(step, false);
    const values = await ctx.requestEnv(fields);
    remember(fields, values);
    const keys = new Set(fields.map((f) => f.key));
    const lines = readEnvLines(ctx).filter((line) => !keys.has(keyOf(line) ?? ''));
    writeEnv(ctx, [...lines, ...fields.map((f) => `${f.key}=${formatValue(values[f.key] ?? '')}`)]);
    ensureGitignored(ctx, ENV_FILE);
    ctx.output(`.env: ${fields.length} valor(es) substituído(s).`);
    return { ok: true };
  },
};
