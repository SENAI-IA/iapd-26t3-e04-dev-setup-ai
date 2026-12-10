// Contrato dos passos 6 e 7: rodar no IntelliJ, decidir se subiu e corrigir.

export const MAX_FIX_ATTEMPTS = 1;

export type RunFailure = 'deploy-error' | 'exited' | 'timeout' | 'http-failed' | 'mcp-unavailable' | 'no-run-config';

export type RunOutcome =
  | { ok: true; url: string; startedInMs: number; viaTerminal: boolean; viaCompose?: boolean }
  | { ok: false; reason: RunFailure; message: string; lastLines: string[]; canUseTerminal: boolean };

export type RunEvent =
  | { type: 'waiting-ide-confirm' }
  | { type: 'waiting-port-free'; port: number }
  | { type: 'output'; line: string }                     // já mascarada
  | { type: 'probing'; url: string; attempt: number }
  | { type: 'outcome'; outcome: RunOutcome };

export type RunCommandResponse = { ok: true } | { ok: false; message: string };

export interface FixStatus { attemptsUsed: number; canFix: boolean }
