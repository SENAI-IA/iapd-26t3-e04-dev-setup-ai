// Regras determinísticas de "subiu ou falhou" lendo o log linha a linha (spec 05, DD-3).
// A IA não participa desta decisão. Mensagens ficam numa tabela só, para ajustar fácil.

export interface ReadinessState {
  startedAt: number | null;          // momento em que o servidor anunciou o início
  failure: string | null;
  exitCode: number | null;
  port: number | null;
  contexts: string[];
}

type Effect =
  | { kind: 'started' }
  | { kind: 'failed'; message: string }
  | { kind: 'port' }
  | { kind: 'context' }
  | { kind: 'exited' };

const RULES: { pattern: RegExp; effect: Effect }[] = [
  // WildFly
  { pattern: /WFLYSRV0025/, effect: { kind: 'started' } },
  { pattern: /WFLYSRV0026/, effect: { kind: 'failed', message: 'O WildFly subiu com erros de implantação.' } },
  { pattern: /WFLYCTL0013|WFLYCTL0186/, effect: { kind: 'failed', message: 'Uma operação de implantação do WildFly falhou.' } },
  { pattern: /Undertow HTTP listener \S+ listening on \S+:(\d+)/, effect: { kind: 'port' } },
  { pattern: /WFLYUT0021: Registered web context: '([^']+)'/, effect: { kind: 'context' } },
  // Spring Boot
  { pattern: /Started \S+ in [\d.]+ seconds/, effect: { kind: 'started' } },
  { pattern: /APPLICATION FAILED TO START/, effect: { kind: 'failed', message: 'A aplicação Spring Boot falhou ao iniciar.' } },
  { pattern: /Tomcat started on port\(?s?\)?:? (\d+)/, effect: { kind: 'port' } },
  { pattern: /context path '(\/[^']*)'/, effect: { kind: 'context' } },
  // Comum
  { pattern: /BUILD FAILURE/, effect: { kind: 'failed', message: 'O build Maven falhou.' } },
  { pattern: /Process finished with exit code (\d+)/, effect: { kind: 'exited' } },
];

// Contextos do próprio servidor, que não são a aplicação.
const IGNORED_CONTEXTS = new Set(['/', '/wildfly-services']);

export function emptyReadiness(): ReadinessState {
  return { startedAt: null, failure: null, exitCode: null, port: null, contexts: [] };
}

export function feedLine(state: ReadinessState, line: string, now: number): void {
  for (const { pattern, effect } of RULES) {
    const match = line.match(pattern);
    if (!match) {
      continue;
    }
    if (effect.kind === 'started' && state.startedAt === null) {
      state.startedAt = now;
    } else if (effect.kind === 'failed') {
      state.failure ??= effect.message;
    } else if (effect.kind === 'port') {
      state.port ??= Number(match[1]);
    } else if (effect.kind === 'context' && !IGNORED_CONTEXTS.has(match[1])) {
      state.contexts.push(match[1]);
    } else if (effect.kind === 'exited') {
      state.exitCode = Number(match[1]);
    }
  }
}

export const DEFAULT_HTTP_PORT = 8080;

export function applicationUrl(state: ReadinessState): string {
  const context = state.contexts[state.contexts.length - 1] ?? '/';
  return `http://localhost:${state.port ?? DEFAULT_HTTP_PORT}${context.startsWith('/') ? context : `/${context}`}`;
}
