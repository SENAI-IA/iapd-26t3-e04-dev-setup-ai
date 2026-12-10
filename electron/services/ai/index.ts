// Ponto único de escolha do provedor de IA. Trocar de serviço = mudar o id escolhido;
// serviço com formato próprio (ex.: Claude) = adaptador próprio + nova entrada em FACTORIES.
import { AI_PROVIDER_PRESETS, type AiProviderId } from '../../../shared/aiProviders';
import { createClaudeProvider } from './claude';
import { createOpenAiCompatibleProvider } from './openAiCompatible';
import type { AiConnection, AiProvider } from './types';

export type { AiResult } from './types';

export interface AiSettings {
  providerId: AiProviderId;
  model?: string; // vazio = modelo padrão do preset
  apiKey: string;
}

const FACTORIES: Record<AiProviderId, (connection: AiConnection) => AiProvider> = {
  gemini: createOpenAiCompatibleProvider,
  openai: createOpenAiCompatibleProvider,
  claude: createClaudeProvider,
};

export function createAiProvider(settings: AiSettings): AiProvider {
  const preset = AI_PROVIDER_PRESETS[settings.providerId];
  return FACTORIES[settings.providerId]({
    baseUrl: preset.baseUrl,
    model: settings.model?.trim() || preset.defaultModel,
    apiKey: settings.apiKey,
  });
}
