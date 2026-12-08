// Provedor para qualquer serviço que aceite o formato Chat Completions da OpenAI
// (Gemini, OpenAI e outros). Usa fetch nativo, sem SDK.
import type { AiConnection, AiErrorCode, AiJsonRequest, AiProvider, AiResult } from './types';

const REQUEST_TIMEOUT_MS = 60_000;

// Formato mínimo da resposta que o app lê; o resto do corpo é ignorado.
interface ChatCompletionBody {
  choices?: {
    finish_reason?: string;
    message?: { content?: string | null; refusal?: string | null };
  }[];
}

export function createOpenAiCompatibleProvider(connection: AiConnection): AiProvider {
  return {
    generateJson: (request) => requestJson(connection, request),
  };
}

async function requestJson(connection: AiConnection, request: AiJsonRequest): Promise<AiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${connection.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${connection.apiKey}`,
      },
      body: JSON.stringify(buildBody(connection.model, request)),
      signal: controller.signal,
    });

    if (!response.ok) {
      return failure(errorFromStatus(response.status));
    }
    return readContent((await response.json()) as ChatCompletionBody);
  } catch (error) {
    return failure(isAbort(error) ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

function buildBody(model: string, request: AiJsonRequest) {
  return {
    model,
    messages: [
      { role: 'system', content: request.system },
      { role: 'user', content: request.user },
    ],
    // Saída estruturada: o provedor restringe a resposta ao schema.
    // O app valida de novo depois, então nada aqui é confiado às cegas.
    response_format: {
      type: 'json_schema',
      json_schema: { name: request.schemaName, schema: request.schema, strict: true },
    },
  };
}

function readContent(body: ChatCompletionBody): AiResult {
  const choice = body.choices?.[0];
  if (!choice?.message) {
    return failure('invalid-response');
  }
  if (choice.message.refusal) {
    return failure('refused');
  }
  if (choice.finish_reason === 'length') {
    return failure('truncated');
  }
  const text = choice.message.content;
  return text ? { ok: true, text } : failure('invalid-response');
}

function errorFromStatus(status: number): AiErrorCode {
  if (status === 401 || status === 403) {
    return 'auth';
  }
  if (status === 429) {
    return 'quota';
  }
  return status >= 500 ? 'server' : 'invalid-response';
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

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

function failure(error: AiErrorCode): AiResult {
  return { ok: false, error, message: MESSAGES[error] };
}
