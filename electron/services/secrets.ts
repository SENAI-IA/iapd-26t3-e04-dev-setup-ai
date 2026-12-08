// Máscara de segredos: valores informados pelo dev (só em memória) e padrões com cara de segredo.
// Usada em toda saída exibida, gravada em log ou enviada à IA.

const MASK = '<mascarado>';
const MIN_SECRET_LENGTH = 3;

const SECRET_PATTERNS: [RegExp, string][] = [
  [/((?:senha|password|passwd|pwd|token|secret|api[_-]?key)["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, `$1${MASK}`],
  [/(\/\/)[^/\s:@]+:[^/\s@]+@/g, `$1${MASK}@`],
];

// Valores digitados pelo dev nesta sessão (ex.: senha do banco). Nunca vão para disco.
const sessionSecrets = new Set<string>();

export function rememberSecrets(values: string[]): void {
  values.filter((v) => v.length >= MIN_SECRET_LENGTH).forEach((v) => sessionSecrets.add(v));
}

export interface MaskResult { text: string; count: number }

export function maskSecretsCounting(text: string): MaskResult {
  let count = 0;
  let masked = text;
  for (const secret of sessionSecrets) {
    const parts = masked.split(secret);
    count += parts.length - 1;
    masked = parts.join(MASK);
  }
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    masked = masked.replace(pattern, (...args: string[]) => {
      count += 1;
      return replacement.replace('$1', args[1] ?? '');
    });
  }
  return { text: masked, count };
}

export function maskSecrets(text: string): string {
  return maskSecretsCounting(text).text;
}
