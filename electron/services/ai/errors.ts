// Erros de provedor de IA em português, iguais para todos os adaptadores:
// o dev vê o mesmo texto qualquer que seja o serviço escolhido.
import type { AiErrorCode, AiResult } from './types';

export const REQUEST_TIMEOUT_MS = 60_000;

const MESSAGES: Record<AiErrorCode, string> = {
  auth: 'Chave de API inválida ou sem permissão. Confira a chave nas configurações.',
  quota: 'Limite de uso do provedor atingido. Aguarde alguns minutos ou troque de provedor.',
  refused: 'O modelo recusou gerar o plano. Tente novamente.',
  truncated: 'A resposta do modelo veio incompleta. Tente novamente.',
  timeout: 'O provedor demorou mais de 60 segundos para responder. Tente novamente.',
  network: 'Sem conexão com o provedor de IA. Verifique a internet.',
  server: 'O provedor de IA está com problemas. Tente novamente em instantes.',
  'invalid-response': 'O provedor devolveu uma resposta inesperada.',
};

export function failure(error: AiErrorCode): AiResult {
  return { ok: false, error, message: MESSAGES[error] };
}

export function errorFromStatus(status: number): AiErrorCode {
  if (status === 401 || status === 403) {
    return 'auth';
  }
  if (status === 429) {
    return 'quota';
  }
  return status >= 500 ? 'server' : 'invalid-response';
}

export function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
