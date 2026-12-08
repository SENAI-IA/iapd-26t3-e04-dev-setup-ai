// Roda um processo sem shell, entrega cada linha (já mascarada) e permite cancelar.
import { spawn } from 'node:child_process';
import { maskSecrets } from '../secrets';

const KEPT_LINES = 200;
const KILL_GRACE_MS = 5_000;

export interface ProcessOptions {
  file: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  stdin?: string;
  timeoutMs: number;
  onLine: (line: string) => void;
}

export interface ProcessResult {
  exitCode: number | null;
  lastLines: string[];
  cancelled: boolean;
  timedOut: boolean;
  spawnError: string | null;
}

export interface RunningProcess {
  done: Promise<ProcessResult>;
  cancel: () => void;
}

export function startProcess(options: ProcessOptions): RunningProcess {
  const lastLines: string[] = [];
  let cancelled = false;
  let timedOut = false;
  const child = spawn(options.file, options.args, { cwd: options.cwd, env: options.env, shell: false });

  const stop = () => {
    child.kill('SIGTERM');
    setTimeout(() => child.exitCode === null && child.kill('SIGKILL'), KILL_GRACE_MS).unref();
  };
  const timer = setTimeout(() => {
    timedOut = true;
    stop();
  }, options.timeoutMs);

  const pushLines = (chunk: Buffer, pending: { text: string }) => {
    pending.text += chunk.toString('utf-8');
    const lines = pending.text.split(/\r?\n/);
    pending.text = lines.pop() ?? '';
    for (const raw of lines) {
      const line = maskSecrets(raw);
      lastLines.push(line);
      if (lastLines.length > KEPT_LINES) {
        lastLines.shift();
      }
      options.onLine(line);
    }
  };
  const out = { text: '' };
  const err = { text: '' };
  child.stdout.on('data', (chunk: Buffer) => pushLines(chunk, out));
  child.stderr.on('data', (chunk: Buffer) => pushLines(chunk, err));
  if (options.stdin !== undefined) {
    child.stdin.end(options.stdin);
  }

  const done = new Promise<ProcessResult>((resolve) => {
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ exitCode: null, lastLines, cancelled, timedOut, spawnError: error.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      [out, err].filter((p) => p.text).forEach((p) => pushLines(Buffer.from('\n'), p));
      resolve({ exitCode: code, lastLines, cancelled, timedOut, spawnError: null });
    });
  });

  return {
    done,
    cancel: () => {
      cancelled = true;
      stop();
    },
  };
}

// Atalho para comandos curtos de verificação: devolve código e saída juntos.
export async function runQuick(file: string, args: string[], timeoutMs = 10_000): Promise<{ code: number | null; output: string }> {
  const lines: string[] = [];
  const result = await startProcess({ file, args, timeoutMs, onLine: (line) => lines.push(line) }).done;
  return { code: result.exitCode, output: lines.join('\n') };
}
