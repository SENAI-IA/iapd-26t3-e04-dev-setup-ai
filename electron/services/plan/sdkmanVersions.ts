// Lista real de versões do SDKMAN (`sdk list java`), para a IA escolher um identificador que existe
// e o validador recusar os inventados (spec 04, DD-18). Só leitura, mas precisa de internet.
import { execFile } from 'node:child_process';

const LIST_TIMEOUT_MS = 20_000;
const MAX_VERSIONS_IN_PROMPT = 40;
const LIST_SCRIPT = 'source "$HOME/.sdkman/bin/sdkman-init.sh" && sdk list "$1"';

// Linhas da tabela do SDKMAN terminam em "| <Identifier>".
export function parseSdkList(output: string): string[] {
  const ids = output
    .split('\n')
    .filter((line) => line.includes('|'))
    .map((line) => line.split('|').pop()?.trim() ?? '')
    .filter((id) => /^[0-9][A-Za-z0-9.+-]*$/.test(id));
  return [...new Set(ids)];
}

// null = não foi possível obter a lista (sem internet, sem SDKMAN, tempo esgotado).
export function listJavaVersions(): Promise<string[] | null> {
  return new Promise((resolve) => {
    execFile(
      'bash',
      ['-c', LIST_SCRIPT, '_', 'java'],
      { timeout: LIST_TIMEOUT_MS, env: { ...process.env, PAGER: 'cat', sdkman_colour_enable: 'false' } },
      (error, stdout) => {
        const versions = error ? [] : parseSdkList(stdout);
        resolve(versions.length > 0 ? versions : null);
      },
    );
  });
}

// Recorte enviado no prompt: só a versão principal que o projeto pede (ex.: 21.*).
export function versionsForMajor(versions: string[], javaVersion: string | null): string[] {
  const major = javaVersion?.match(/^\d+/)?.[0];
  const filtered = major ? versions.filter((v) => v.startsWith(`${major}.`)) : versions;
  return filtered.slice(0, MAX_VERSIONS_IN_PROMPT);
}
