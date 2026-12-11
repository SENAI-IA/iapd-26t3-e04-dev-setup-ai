// Regras determinísticas de "subiu ou falhou" lendo o log linha a linha (spec 06, DD-3).
// A IA não participa desta decisão. Mensagens ficam numa tabela só, para ajustar fácil.

export type ServerKind = 'wildfly' | 'spring-boot';

export interface ReadinessState {
  startedAt: number | null;          // momento em que o servidor anunciou o início
  server: ServerKind | null;
  failure: string | null;
  exitCode: number | null;
  port: number | null;
  contexts: string[];
}

type Effect =
  | { kind: 'started'; server: ServerKind }
  | { kind: 'failed'; message: string }
  | { kind: 'port' }
  | { kind: 'context' }
  | { kind: 'build-ended' }
  | { kind: 'exited' };

export const BUILD_ONLY_MESSAGE = 'O Maven terminou sem subir servidor: o goal da run config só compila. Use um goal que sobe a aplicação (ex.: wildfly:dev).';
export const NO_DEPLOYMENT_MESSAGE = 'O WildFly subiu, mas a aplicação não foi implantada (nenhum contexto web registrado).';

const RULES: { pattern: RegExp; effect: Effect }[] = [
  // WildFly
  { pattern: /WFLYSRV0025/, effect: { kind: 'started', server: 'wildfly' } },
  { pattern: /WFLYSRV0026/, effect: { kind: 'failed', message: 'O WildFly subiu com erros de implantação.' } },
  { pattern: /WFLYCTL0013|WFLYCTL0186/, effect: { kind: 'failed', message: 'Uma operação de implantação do WildFly falhou.' } },
  { pattern: /WFLYSRV0021|WFLYCTL0080/, effect: { kind: 'failed', message: 'A implantação da aplicação no WildFly falhou.' } },
  { pattern: /Undertow HTTP listener \S+ listening on \S+:(\d+)/, effect: { kind: 'port' } },
  { pattern: /WFLYUT0021: Registered web context: '([^']+)'/, effect: { kind: 'context' } },
  // Spring Boot
  { pattern: /Started \S+ in [\d.]+ seconds/, effect: { kind: 'started', server: 'spring-boot' } },
  { pattern: /APPLICATION FAILED TO START/, effect: { kind: 'failed', message: 'A aplicação Spring Boot falhou ao iniciar.' } },
  { pattern: /Tomcat started on port\(?s?\)?:? (\d+)/, effect: { kind: 'port' } },
  { pattern: /context path '(\/[^']*)'/, effect: { kind: 'context' } },
  // Comum
  { pattern: /BUILD FAILURE/, effect: { kind: 'failed', message: 'O build Maven falhou.' } },
  // Goals que sobem servidor só imprimem BUILD SUCCESS quando o servidor para.
  { pattern: /BUILD SUCCESS/, effect: { kind: 'build-ended' } },
  { pattern: /Process finished with exit code (\d+)/, effect: { kind: 'exited' } },
];

// Contextos do próprio servidor, que não são a aplicação.
const IGNORED_CONTEXTS = new Set(['/wildfly-services']);

export function emptyReadiness(): ReadinessState {
  return { startedAt: null, server: null, failure: null, exitCode: null, port: null, contexts: [] };
}

function apply(state: ReadinessState, effect: Effect, match: RegExpMatchArray, now: number): void {
  switch (effect.kind) {
    case 'started':
      if (state.startedAt === null) {
        state.startedAt = now;
        state.server = effect.server;
      }
      return;
    case 'failed':
      state.failure ??= effect.message;
      return;
    case 'port':
      state.port ??= Number(match[1]);
      return;
    case 'context':
      if (!IGNORED_CONTEXTS.has(match[1])) {
        state.contexts.push(match[1]);
      }
      return;
    case 'build-ended':
      if (state.startedAt === null) {
        state.failure ??= BUILD_ONLY_MESSAGE;
      }
      return;
    case 'exited':
      state.exitCode = Number(match[1]);
  }
}

export function feedLine(state: ReadinessState, line: string, now: number): void {
  for (const { pattern, effect } of RULES) {
    const match = line.match(pattern);
    if (match) {
      apply(state, effect, match, now);
    }
  }
}

export type ProbeDecision = 'wait' | 'probe' | 'no-deployment';

// Quando testar a URL. Com contexto registrado, testa já. Sem contexto, o WildFly responderia a
// própria página de boas-vindas: depois da espera, é falha de implantação, não aplicação no ar.
export function probeDecision(state: ReadinessState, now: number, graceMs: number): ProbeDecision {
  if (state.startedAt === null) {
    return 'wait';
  }
  if (state.contexts.length > 0) {
    return 'probe';
  }
  if (now - state.startedAt <= graceMs) {
    return 'wait';
  }
  return state.server === 'wildfly' ? 'no-deployment' : 'probe';
}

export const DEFAULT_HTTP_PORT = 8080;

export function applicationUrl(state: ReadinessState): string {
  const context = state.contexts[state.contexts.length - 1] ?? '/';
  return `http://localhost:${state.port ?? DEFAULT_HTTP_PORT}${context.startsWith('/') ? context : `/${context}`}`;
}
