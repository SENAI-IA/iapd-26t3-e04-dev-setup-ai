// Trecho relevante do log enviado à IA na correção: blocos de erro com contexto + últimas linhas.
// As linhas já chegam mascaradas; a máscara é aplicada de novo por segurança (spec 05, DD-7).
import { maskSecrets } from '../secrets';

const MAX_LINES = 300;
const TAIL_LINES = 80;
const CONTEXT_LINES = 10;
const ERROR_PATTERN = /ERROR|Caused by:|Exception|BUILD FAILURE|FAILED/;

export function buildLogExcerpt(lines: string[]): string[] {
  const keep = new Set<number>();
  lines.forEach((line, index) => {
    if (ERROR_PATTERN.test(line)) {
      for (let i = Math.max(0, index - 2); i <= Math.min(lines.length - 1, index + CONTEXT_LINES); i += 1) {
        keep.add(i);
      }
    }
  });
  for (let i = Math.max(0, lines.length - TAIL_LINES); i < lines.length; i += 1) {
    keep.add(i);
  }
  const indexes = [...keep].sort((a, b) => a - b);
  // Se passar do limite, preserva as últimas linhas (onde costuma estar a falha final).
  return indexes.slice(-MAX_LINES).map((i) => maskSecrets(lines[i]));
}
