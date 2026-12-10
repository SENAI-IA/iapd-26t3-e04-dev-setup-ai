// Provedores de IA disponíveis: dados que a interface exibe e o main usa para conectar.
// Serviço compatível com a API da OpenAI: basta uma entrada nova aqui. Formato próprio
// (ex.: Claude): entrada aqui + adaptador em electron/services/ai/.

export type AiProviderId = 'gemini' | 'openai' | 'claude';

// Motivos de falha de qualquer provedor, já traduzidos em mensagem no main.
export type AiErrorCode =
  | 'auth'      // chave inválida ou sem permissão
  | 'quota'     // limite de uso atingido
  | 'refused'   // o modelo recusou responder
  | 'truncated' // resposta cortada por limite de tokens
  | 'timeout'
  | 'network'
  | 'server'    // erro do lado do provedor
  | 'invalid-response';

export interface AiProviderPreset {
  label: string;
  baseUrl: string;      // sem barra no final; cada adaptador acrescenta o caminho do endpoint
  defaultModel: string; // o dev pode trocar na tela
  apiKeyUrl: string;    // onde o dev gera a chave
  usesDataForTraining: boolean; // tier gratuito que pode usar o conteúdo enviado
}

export const AI_PROVIDER_IDS: AiProviderId[] = ['gemini', 'openai', 'claude'];

export const DEFAULT_AI_PROVIDER: AiProviderId = 'gemini';

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  gemini: {
    label: 'Google Gemini (tier gratuito)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-3.8-flash',
    apiKeyUrl: 'https://aistudio.google.com/apikey',
    usesDataForTraining: true,
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    // Ainda não usado no MVP: confirmar o modelo vigente antes de ativar.
    defaultModel: 'gpt-4o-mini',
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    usesDataForTraining: false,
  },
  claude: {
    label: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-5-5',
    apiKeyUrl: 'https://platform.claude.com/settings/keys',
    usesDataForTraining: false,
  },
};
