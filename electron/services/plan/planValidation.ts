// Validador do plano devolvido pela IA. Tudo que roda na máquina passa por aqui antes:
// formato, ação do catálogo, regra de cada parâmetro e coerência com os fatos (spec 04, DD-6).
import path from 'node:path';
import {
  ACTION_TYPES, CATALOG, MAVEN_RUN_GOALS, RUN_ENV_ITEM_PATTERN, WILDFLY_GOALS, listParam, paramValue,
  type ActionParam, type ActionType, type ParamRule,
} from '../../../shared/catalog';
import { SECRET_KEY_PATTERN } from '../../../shared/execution';
import type { AiFixPlan, AiPlan, AiPlanStep } from '../../../shared/plan';
import type { ProjectFacts } from '../../../shared/project';
import type { ScanResult } from '../../../shared/scan';
import { isObject } from '../validation';

const MAX_TITLE = 120;
const MAX_REASON = 600;

export interface ValidationContext {
  facts: ProjectFacts;
  scan: ScanResult;
  sdkmanJavaVersions: string[] | null;   // null = lista não conferida
  home: string;
}

export type ValidationResult<T> = { ok: true; plan: T } | { ok: false; errors: string[] };

const isString = (value: unknown): value is string => typeof value === 'string';
const isActionType = (value: unknown): value is ActionType => ACTION_TYPES.some((a) => a === value);

function isParamList(value: unknown): value is ActionParam[] {
  return Array.isArray(value) && value.every((p) => isObject(p) && isString(p.name) && isString(p.value));
}

function checkRule(rule: ParamRule, value: string): string | null {
  switch (rule.kind) {
    case 'enum':
      return rule.values.includes(value) ? null : `valor "${value}" não permitido para ${rule.name}`;
    case 'pattern':
      return rule.pattern.test(value) ? null : `formato inválido para ${rule.name}: "${value}"`;
    case 'text':
      return value.length <= rule.maxLength ? null : `${rule.name} passa de ${rule.maxLength} caracteres`;
    case 'boolean':
      return value === 'true' || value === 'false' ? null : `${rule.name} deve ser true ou false`;
    case 'list':
      return value.split(',').some((v) => v.trim()) ? null : `${rule.name} vazio`;
  }
}

function checkParams(action: ActionType, params: ActionParam[]): string[] {
  const rules = CATALOG[action].params;
  const errors = params.filter((p) => !rules.some((r) => r.name === p.name)).map((p) => `parâmetro desconhecido "${p.name}"`);
  for (const rule of rules) {
    const value = paramValue(params, rule.name);
    if (!value) {
      if (rule.required) {
        errors.push(`falta o parâmetro ${rule.name}`);
      }
      continue;
    }
    const error = checkRule(rule, value);
    if (error) {
      errors.push(error);
    }
  }
  return errors;
}

// Caminhos que existirão depois dos passos anteriores do próprio plano.
function plannedPaths(steps: AiPlanStep[], index: number, home: string) {
  const before = steps.slice(0, index);
  return {
    jdks: before.filter((s) => s.action === 'sdkman.install' && paramValue(s.params, 'candidate') === 'java')
      .map((s) => path.join(home, '.sdkman/candidates/java', paramValue(s.params, 'version'))),
    wildflys: before.filter((s) => s.action === 'wildfly.download')
      .map((s) => path.join(home, 'dev/server', `wildfly-${paramValue(s.params, 'version')}`)),
  };
}

function checkWildflyPath(wildflyPath: string, ctx: ValidationContext, planned: ReturnType<typeof plannedPaths>): string[] {
  const known = [...ctx.scan.wildflys.map((w) => w.path), ...planned.wildflys];
  return known.includes(wildflyPath) ? [] : [`WildFly "${wildflyPath}" não existe na varredura nem é baixado antes`];
}

// Senha nunca vem da IA: chave de segredo vai sem valor e o dev informa na hora.
function checkRunEnv(params: ActionParam[]): string[] {
  return listParam(params, 'env').flatMap((item) => {
    if (!RUN_ENV_ITEM_PATTERN.test(item)) {
      return [`item de env inválido: "${item}"`];
    }
    const key = item.split('=')[0];
    return item.includes('=') && SECRET_KEY_PATTERN.test(key) ? [`env ${key} é segredo: mande só a chave, sem valor`] : [];
  });
}

// Sem o plugin no pom, goal do WildFly ainda vale se houver um WildFly local para o plugin usar.
function checkMavenGoal(step: AiPlanStep, ctx: ValidationContext, planned: ReturnType<typeof plannedPaths>): string[] {
  const goal = paramValue(step.params, 'goal');
  const module = paramValue(step.params, 'module') || null;
  if (!(goal in MAVEN_RUN_GOALS)) {
    return [`run config maven precisa de goal que sobe a aplicação: ${Object.keys(MAVEN_RUN_GOALS).join(', ')}`];
  }
  if (module && !ctx.facts.pom.modules.includes(module)) {
    return [`módulo "${module}" não existe no pom.xml`];
  }
  const plugin = MAVEN_RUN_GOALS[goal];
  if (ctx.facts.pom.plugins.some((p) => p.plugin === plugin && p.module === module)) {
    return [];
  }
  const wildflyPath = paramValue(step.params, 'wildflyPath');
  if (WILDFLY_GOALS.includes(goal) && wildflyPath) {
    return checkWildflyPath(wildflyPath, ctx, planned);
  }
  const hint = WILDFLY_GOALS.includes(goal) ? ' (ou informe wildflyPath de um WildFly local)' : '';
  return [`goal ${goal} exige ${plugin} no módulo ${module ?? 'raiz'}${hint}`];
}

function checkRunConfig(step: AiPlanStep, ctx: ValidationContext, planned: ReturnType<typeof plannedPaths>): string[] {
  if (paramValue(step.params, 'kind') === 'wildfly-local') {
    return checkWildflyPath(paramValue(step.params, 'wildflyPath'), ctx, planned);
  }
  return [...checkMavenGoal(step, ctx, planned), ...checkRunEnv(step.params)];
}

function checkComposeUp(step: AiPlanStep, ctx: ValidationContext): string[] {
  const file = paramValue(step.params, 'file');
  const errors = ctx.facts.composeFiles.some((f) => f.name === file) ? [] : [`compose "${file}" não está entre os arquivos do projeto`];
  if (paramValue(step.params, 'publish') && !paramValue(step.params, 'service')) {
    errors.push('publish exige service (a porta é de um serviço só)');
  }
  return errors;
}

function checkJdkPath(jdkPath: string, ctx: ValidationContext, planned: ReturnType<typeof plannedPaths>): string[] {
  const known = [...ctx.scan.jdks.map((j) => j.path), ...planned.jdks];
  return known.includes(jdkPath) ? [] : [`JDK "${jdkPath}" não existe na varredura nem é instalado antes`];
}

function checkContext(step: AiPlanStep, index: number, steps: AiPlanStep[], ctx: ValidationContext): string[] {
  const planned = plannedPaths(steps, index, ctx.home);
  switch (step.action) {
    case 'env.createFromExample':
    case 'env.updateValues': {
      const unknown = listParam(step.params, 'keys').filter((k) => !ctx.facts.envExampleKeys.includes(k));
      return unknown.length ? [`chaves fora do .env.example: ${unknown.join(', ')}`] : [];
    }
    case 'ide.setProjectJdk':
      return checkJdkPath(paramValue(step.params, 'jdkPath'), ctx, planned);
    case 'maven.build': {
      const jdkPath = paramValue(step.params, 'jdkPath');
      return jdkPath ? checkJdkPath(jdkPath, ctx, planned) : [];
    }
    case 'docker.composeUp':
      return checkComposeUp(step, ctx);
    case 'ide.createRunConfig':
      return checkRunConfig(step, ctx, planned);
    case 'sdkman.install': {
      const version = paramValue(step.params, 'version');
      const javaList = ctx.sdkmanJavaVersions;
      const isJava = paramValue(step.params, 'candidate') === 'java';
      return isJava && javaList && !javaList.includes(version) ? [`versão "${version}" não existe no SDKMAN`] : [];
    }
    default:
      return [];
  }
}

function validateStep(raw: unknown, index: number, all: AiPlanStep[], ctx: ValidationContext): string[] {
  const label = `passo ${index + 1}`;
  if (!isObject(raw) || !isString(raw.title) || !isString(raw.reason) || !isParamList(raw.params)) {
    return [`${label}: formato inválido`];
  }
  if (!isActionType(raw.action)) {
    return [`${label}: ação "${String(raw.action)}" não existe no catálogo`];
  }
  const step: AiPlanStep = { action: raw.action, params: raw.params, title: raw.title, reason: raw.reason };
  const errors = [...checkParams(step.action, step.params), ...checkContext(step, index, all, ctx)];
  if (step.title.length > MAX_TITLE || step.reason.length > MAX_REASON) {
    errors.push('título ou justificativa longos demais');
  }
  return errors.map((e) => `${label}: ${e}`);
}

function isTextList<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

const isOkItem = (v: unknown): v is AiPlan['alreadyOk'][number] => isObject(v) && isString(v.item) && isString(v.reason);

export function validatePlan(raw: unknown, ctx: ValidationContext): ValidationResult<AiPlan> {
  if (!isObject(raw) || !Array.isArray(raw.steps) || !isTextList(raw.alreadyOk, isOkItem) || !isTextList(raw.warnings, isString)) {
    return { ok: false, errors: ['a resposta não segue o schema (steps, alreadyOk, warnings)'] };
  }
  const steps: unknown[] = raw.steps;
  const typed = steps.filter((s): s is AiPlanStep => isObject(s) && isActionType(s.action) && isParamList(s.params));
  const errors = steps.flatMap((s, i) => validateStep(s, i, typed, ctx));
  return errors.length
    ? { ok: false, errors }
    : { ok: true, plan: { steps: typed, alreadyOk: raw.alreadyOk, warnings: raw.warnings } };
}

export function validateFixPlan(raw: unknown, ctx: ValidationContext): ValidationResult<AiFixPlan> {
  if (!isObject(raw) || !isString(raw.diagnosis)) {
    return { ok: false, errors: ['a resposta não tem o campo diagnosis'] };
  }
  const result = validatePlan(raw, ctx);
  return result.ok ? { ok: true, plan: { ...result.plan, diagnosis: raw.diagnosis } } : result;
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
