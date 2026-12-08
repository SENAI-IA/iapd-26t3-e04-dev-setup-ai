// Logs locais de auditoria em userData/logs. Quem chama já entrega o conteúdo mascarado.
import { app, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export function logsDir(): string {
  const dir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function timestampedName(prefix: string, extension: string): string {
  return `${prefix}-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`;
}

export function writeJsonLog(prefix: string, content: unknown): void {
  try {
    fs.writeFileSync(path.join(logsDir(), timestampedName(prefix, 'json')), JSON.stringify(content, null, 2));
  } catch (error) {
    console.error('[logs] não foi possível gravar o log:', error);
  }
}

export function appendJsonLine(file: string, entry: Record<string, unknown>): void {
  try {
    fs.appendFileSync(path.join(logsDir(), file), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
  } catch (error) {
    console.error('[logs] não foi possível gravar o log:', error);
  }
}

export async function openLogsFolder(): Promise<void> {
  await shell.openPath(logsDir());
}
