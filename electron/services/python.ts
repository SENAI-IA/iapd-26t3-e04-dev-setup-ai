// Executa os scripts Python de scripts/scan/ e devolve o JSON do stdout como resultado tipado.
// Sem shell: argumentos vão como lista (clean-code.md, segurança).
import { app } from 'electron';
import { execFile, type ExecFileException } from 'node:child_process';
import path from 'node:path';
import type { ScriptErrorCode } from '../../shared/ide';

const SCRIPTS_DIR = 'scripts/scan';
const MAX_OUTPUT_BYTES = 10 * 1024 * 1024;

export type ScriptResult =
  | { ok: true; data: unknown }
  | { ok: false; error: ScriptErrorCode; message: string };

export interface ScriptOptions {
  timeoutMs: number;
  label: string;                     // ex.: "A varredura", usado nas mensagens
}

export function runPythonScript(script: string, args: string[], options: ScriptOptions): Promise<ScriptResult> {
  // No app empacotado os scripts ficam em app.asar.unpacked (asarUnpack), pois o python3 não lê o .asar.
  // Em desenvolvimento o caminho não contém "app.asar" e a troca não tem efeito.
  const appRoot = app.getAppPath().replace('app.asar', 'app.asar.unpacked');
  const scriptPath = path.join(appRoot, SCRIPTS_DIR, script);
  return new Promise((resolve) => {
    execFile(
      'python3',
      [scriptPath, ...args],
      { timeout: options.timeoutMs, maxBuffer: MAX_OUTPUT_BYTES },
      (error, stdout, stderr) => {
        if (error) {
          resolve(fromError(error, stderr, options));
          return;
        }
        resolve(parseOutput(stdout, script, options.label));
      },
    );
  });
}

function parseOutput(stdout: string, script: string, label: string): ScriptResult {
  try {
    return { ok: true, data: JSON.parse(stdout) };
  } catch {
    console.error(`[python] ${script} devolveu saída que não é JSON:`, stdout.slice(0, 500));
    return { ok: false, error: 'invalid-output', message: `${label} retornou dados inesperados.` };
  }
}

function fromError(error: ExecFileException, stderr: string, options: ScriptOptions): ScriptResult {
  if (error.code === 'ENOENT') {
    return { ok: false, error: 'python-missing', message: 'Python 3 não encontrado. Instale com `sudo apt install python3`.' };
  }
  if (error.killed) {
    const seconds = Math.round(options.timeoutMs / 1000);
    return { ok: false, error: 'timeout', message: `${options.label} demorou mais de ${seconds} s. Tente novamente.` };
  }
  const firstLine = stderr.trim().split('\n').pop() ?? '';
  console.error(`[python] falha:`, stderr);
  return { ok: false, error: 'failed', message: `${options.label} falhou. ${firstLine}`.trim() };
}
