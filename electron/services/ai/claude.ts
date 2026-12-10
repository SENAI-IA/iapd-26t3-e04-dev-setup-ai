// Provedor Anthropic Claude (Messages API). Formato próprio, por isso adaptador separado;
// implementa a mesma interface AiProvider (spec 04, DD-19). Usa fetch nativo, sem SDK.
import { errorFromStatus, failure, isAbort, REQUEST_TIMEOUT_MS } from './errors';
import type { AiConnection, AiJsonRequest, AiProvider, AiResult } from './types';

const ANTHROPIC_VERSION = '2023-06-01';
// O raciocínio do modelo conta neste limite; um plano cabe com folga.
const MAX_OUTPUT_TOKENS = 16_000;
// Esforço menor que o padrão do modelo, para a resposta caber no limite de 60 s.
const EFFORT = 'medium';

// Formato mínimo da resposta que o app lê; o resto do corpo é ignorado.
interface MessagesBody {
  stop_reason?: string | null;
  content?: { type?: string; text?: string }[];
}

export function createClaudeProvider(connection: AiConnection): AiProvider {
  return {
    generateJson: (request) => requestJson(connection, request),
  };
}

async function requestJson(connection: AiConnection, request: AiJsonRequest): Promise<AiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${connection.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': connection.apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify(buildBody(connection.model, request)),
      signal: controller.signal,
    });

    if (!response.ok) {
      return failure(errorFromStatus(response.status));
    }
    return readContent((await response.json()) as MessagesBody);
  } catch (error) {
    return failure(isAbort(error) ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

function buildBody(model: string, request: AiJsonRequest) {
  return {
    model,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: request.system,
    messages: [{ role: 'user', content: request.user }],
    // Saída estruturada: o provedor restringe a resposta ao schema.
    // O app valida de novo depois, então nada aqui é confiado às cegas.
    output_config: {
      format: { type: 'json_schema', schema: request.schema },
      effort: EFFORT,
    },
  };
}

function readContent(body: MessagesBody): AiResult {
  if (body.stop_reason === 'refusal') {
    return failure('refused');
  }
  if (body.stop_reason === 'max_tokens') {
    return failure('truncated');
  }
  const text = body.content?.find((block) => block.type === 'text')?.text;
  return text ? { ok: true, text } : failure('invalid-response');
}
