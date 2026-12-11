// Type guards dos JSONs devolvidos pelos scripts Python: o main só repassa o que bate com o contrato.
import type { IdeCheckResult, IntellijInstall } from '../../shared/ide';
import type { ProjectFacts, ProjectLocalDefaults } from '../../shared/project';
import { PORTS_OF_INTEREST, SCAN_SCHEMA_VERSION, TOOL_IDS, type ScanResult } from '../../shared/scan';

type Json = Record<string, unknown>;

export const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isNullableString = (value: unknown) => value === null || isString(value);
const isNullableBoolean = (value: unknown) => value === null || isBoolean(value);
const isArrayOf = <T>(value: unknown, guard: (item: unknown) => item is T): value is T[] =>
  Array.isArray(value) && value.every(guard);
const isStringArray = (value: unknown): value is string[] => isArrayOf(value, isString);

function isInstall(value: unknown): value is IntellijInstall {
  return isObject(value) && isString(value.version) && isString(value.path) && isString(value.launcher) &&
    (value.edition === 'ultimate' || value.edition === 'community') && isString(value.source);
}

export function isIdeCheckResult(value: unknown): value is IdeCheckResult {
  return isObject(value) && isString(value.projectPath) &&
    (value.installed === null || isInstall(value.installed)) && isArrayOf(value.others, isInstall) &&
    isBoolean(value.supportsMcp) && isBoolean(value.running) && isBoolean(value.projectOpen) &&
    ['active', 'inactive', 'ide-closed', 'unsupported-version'].includes(String(value.mcp)) &&
    isNullableString(value.mcpUrl) && isNullableString(value.configDir);
}

const isTool = (value: unknown) => isObject(value) && isNullableString(value.version) && isNullableString(value.path);

const isJdk = (value: unknown): value is ScanResult['jdks'][number] =>
  isObject(value) && isString(value.version) && isString(value.path) && isBoolean(value.active) &&
  (value.source === 'sdkman' || value.source === 'system');

const isWildfly = (value: unknown): value is ScanResult['wildflys'][number] =>
  isObject(value) && isNullableString(value.version) && isString(value.name) && isString(value.path);

const isCluster = (value: unknown): value is ScanResult['postgres'][number] =>
  isObject(value) && isString(value.version) && typeof value.port === 'number' && isBoolean(value.online);

const isScanError = (value: unknown): value is ScanResult['errors'][number] =>
  isObject(value) && isString(value.item) && isString(value.message);

export function isScanResult(value: unknown): value is ScanResult {
  if (!isObject(value) || value.schemaVersion !== SCAN_SCHEMA_VERSION || !isString(value.collectedAt)) {
    return false;
  }
  const { os, tools, docker, ports } = value;
  return isObject(os) && isString(os.distro) && isString(os.version) && isStringArray(os.idLike) &&
    isString(os.arch) && isBoolean(os.apt) && isBoolean(os.sudoGroup) &&
    isObject(tools) && TOOL_IDS.every((id) => isTool(tools[id])) &&
    isArrayOf(value.jdks, isJdk) && isArrayOf(value.wildflys, isWildfly) && isArrayOf(value.postgres, isCluster) &&
    isObject(docker) && isNullableBoolean(docker.running) && isNullableBoolean(docker.userHasAccess) &&
    isObject(ports) && PORTS_OF_INTEREST.every((port) => isBoolean(ports[port])) &&
    isArrayOf(value.errors, isScanError);
}

const isPlugin = (value: unknown) => isObject(value) && isNullableString(value.module) && isString(value.plugin);

function isPom(value: unknown): boolean {
  return isObject(value) && isBoolean(value.found) && isNullableString(value.packaging) &&
    isStringArray(value.modules) && isNullableString(value.javaVersion) && isNullableString(value.wildflyVersion) &&
    isBoolean(value.usesPostgres) && Array.isArray(value.plugins) && value.plugins.every(isPlugin);
}

const isExcerpt = (value: unknown) => isObject(value) && isString(value.name) && isString(value.excerpt);

export function isProjectReaderOutput(value: unknown): value is { facts: ProjectFacts; localDefaults: ProjectLocalDefaults } {
  if (!isObject(value) || !isObject(value.facts) || !isObject(value.localDefaults)) {
    return false;
  }
  const facts = value.facts;
  return isString(facts.projectPath) && isPom(facts.pom) && isObject(facts.sdkmanrc) &&
    isObject(facts.mavenWrapper) && isBoolean(facts.mavenWrapper.present) &&
    Array.isArray(facts.composeFiles) && facts.composeFiles.every(isExcerpt) &&
    isStringArray(facts.standaloneFiles) && isStringArray(facts.envExampleKeys) &&
    (facts.readme === null || isExcerpt(facts.readme)) && isStringArray(facts.missing) &&
    isNullableString(value.localDefaults.databaseUrl);
}
