// Contrato de cada ação do executor: verificar (antes e depois) e executar (spec 05, DD-2).
import type { EnvField } from '../../../../shared/execution';
import type { PlanStep } from '../../../../shared/plan';
import { startProcess, type ProcessOptions, type ProcessResult } from '../process';

export interface ExecContext {
  projectPath: string;
  home: string;
  output: (line: string) => void;
  trackCancel: (cancel: (() => void) | null) => void;
  requestEnv: (fields: EnvField[]) => Promise<Record<string, string>>;
  requestConfirm: (instruction: string) => Promise<void>;
  notifySudo: (command: string) => void;
}

export type RunResult = { ok: true; note?: string } | { ok: false; message: string };

export interface ActionHandler {
  // Sem check: não há verificação prévia e o resultado de run decide.
  check?: (step: PlanStep, ctx: ExecContext) => Promise<boolean>;
  // false = sempre executa, mesmo que check passe antes (ex.: atualizar valores do .env).
  preCheck?: boolean;
  run: (step: PlanStep, ctx: ExecContext) => Promise<RunResult>;
}

const PKEXEC_DISMISSED = [126, 127];

// Roda um processo ligado à tela (saída em tempo real e botão Cancelar).
export async function runTracked(ctx: ExecContext, options: Omit<ProcessOptions, 'onLine'>): Promise<ProcessResult> {
  const running = startProcess({ ...options, onLine: ctx.output });
  ctx.trackCancel(running.cancel);
  const result = await running.done;
  ctx.trackCancel(null);
  return result;
}

export function toRunResult(result: ProcessResult, usesPkexec = false): RunResult {
  if (result.cancelled) {
    return { ok: false, message: 'Cancelado pelo dev.' };
  }
  if (result.timedOut) {
    return { ok: false, message: 'Tempo limite esgotado.' };
  }
  if (result.spawnError) {
    return { ok: false, message: `Não foi possível iniciar o comando: ${result.spawnError}` };
  }
  if (usesPkexec && PKEXEC_DISMISSED.includes(result.exitCode ?? 0)) {
    return { ok: false, message: 'Autenticação cancelada.' };
  }
  return result.exitCode === 0
    ? { ok: true }
    : { ok: false, message: `Comando terminou com código ${result.exitCode}. ${result.lastLines.slice(-3).join(' ')}`.trim() };
}

// Roda com privilégio pela janela de senha do sistema (pkexec): o app nunca vê a senha.
export async function runWithPkexec(ctx: ExecContext, args: string[], timeoutMs: number): Promise<RunResult> {
  ctx.notifySudo(args.join(' '));
  return toRunResult(await runTracked(ctx, { file: 'pkexec', args, timeoutMs }), true);
}
