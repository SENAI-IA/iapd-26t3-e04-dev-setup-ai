// Provedores de IA disponíveis: dados que a interface exibe e o main usa para conectar.
// Para adicionar um serviço compatível com a API da OpenAI, basta uma entrada nova aqui.

export type AiProviderId = 'gemini' | 'openai';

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
  baseUrl: string;      // sem barra no final; o main acrescenta /chat/completions
  defaultModel: string; // o dev pode trocar na tela
  apiKeyUrl: string;    // onde o dev gera a chave
  usesDataForTraining: boolean; // tier gratuito que pode usar o conteúdo enviado
}

export const AI_PROVIDER_IDS: AiProviderId[] = ['gemini', 'openai'];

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
};
