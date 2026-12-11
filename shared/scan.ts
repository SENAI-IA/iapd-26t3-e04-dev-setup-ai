// Contrato do passo 3 (varredura): fatos da máquina devolvidos por scripts/scan/scan.py.
import type { ScriptErrorCode } from './ide';

export const SCAN_SCHEMA_VERSION = 1;

export const TOOL_IDS = ['maven', 'git', 'docker', 'dockerCompose', 'psql', 'sdkman'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export const PORTS_OF_INTEREST = ['3306', '5432', '8080', '9990'] as const;
export type PortOfInterest = (typeof PORTS_OF_INTEREST)[number];

export interface ToolInfo { version: string | null; path: string | null }
export interface JdkInfo { version: string; path: string; source: 'sdkman' | 'system'; active: boolean }
export interface WildflyInfo { version: string | null; name: string; path: string }
export interface PostgresCluster { version: string; port: number; online: boolean }

export interface ScanResult {
  schemaVersion: number;
  collectedAt: string;
  os: { distro: string; version: string; idLike: string[]; arch: string; apt: boolean; sudoGroup: boolean };
  jdks: JdkInfo[];
  tools: Record<ToolId, ToolInfo>;
  wildflys: WildflyInfo[];
  postgres: PostgresCluster[];
  docker: { running: boolean | null; userHasAccess: boolean | null };
  ports: Record<PortOfInterest, boolean>;
  errors: { item: string; message: string }[];
}

export type ScanResponse =
  | { ok: true; data: ScanResult }
  | { ok: false; error: ScriptErrorCode; message: string };
