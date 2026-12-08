// Contrato único de provedor de IA. O resto do app depende só desta interface,
// nunca de um fornecedor específico (regra 7 de architecture.md).
import type { AiErrorCode } from '../../../shared/aiProviders';

export type { AiErrorCode };

export interface AiJsonRequest {
  system: string;
  user: string;
  schemaName: string;                 // identificador curto do schema, ex.: "setup_plan"
  schema: Record<string, unknown>;    // JSON Schema da resposta esperada
}

export type AiResult =
  | { ok: true; text: string }
  | { ok: false; error: AiErrorCode; message: string };

export interface AiProvider {
  // Pede ao modelo uma resposta em JSON conforme o schema. Nunca lança exceção.
  generateJson(request: AiJsonRequest): Promise<AiResult>;
}

export interface AiConnection {
  baseUrl: string;
  model: string;
  apiKey: string;
}
