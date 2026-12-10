// Lê de forma incremental o arquivo de saída do run (fullOutputPath do MCP), que cresce
// enquanto a aplicação roda. IntelliJ e app estão na mesma máquina (spec 06, DD-1).
import fs from 'node:fs';

const POLL_MS = 500;

export function tailFile(file: string, onLine: (line: string) => void): () => void {
  let offset = 0;
  let pending = '';
  const timer = setInterval(() => {
    let size: number;
    try {
      size = fs.statSync(file).size;
    } catch {
      return; // arquivo ainda não criado ou já removido
    }
    if (size <= offset) {
      return;
    }
    const buffer = Buffer.alloc(size - offset);
    const fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, buffer, 0, buffer.length, offset);
    } finally {
      fs.closeSync(fd);
    }
    offset = size;
    const lines = (pending + buffer.toString('utf-8')).split(/\r?\n/);
    pending = lines.pop() ?? '';
    lines.forEach(onLine);
  }, POLL_MS);
  return () => clearInterval(timer);
}
