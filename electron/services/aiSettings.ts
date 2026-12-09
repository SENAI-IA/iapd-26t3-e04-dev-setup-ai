// Configurações de IA: provedor, modelo e chave. A chave fica criptografada pelo cofre do
// sistema (safeStorage); sem cofre seguro, só em memória durante a sessão. Nunca vai ao renderer.
import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { AI_PROVIDER_IDS, DEFAULT_AI_PROVIDER, type AiProviderId } from '../../shared/aiProviders';
import type { AiSettingsInput, AiSettingsPublic } from '../../shared/types';
import type { AiSettings } from './ai';
import { isObject } from './validation';

interface StoredSettings {
  providerId: AiProviderId;
  model: string;
  encryptedKeys: Partial<Record<AiProviderId, string>>;   // base64
}

const MAX_MODEL_LENGTH = 100;
const MAX_KEY_LENGTH = 500;
const sessionKeys: Partial<Record<AiProviderId, string>> = {};

// Chave padrão do .env (fora do git), usada só quando o usuário não informou nenhuma.
const ENV_KEY_BY_PROVIDER: Partial<Record<AiProviderId, string>> = { gemini: 'GEMINI_API_KEY' };

function readEnvKey(providerId: AiProviderId): string | null {
  const name = ENV_KEY_BY_PROVIDER[providerId];
  const value = name ? process.env[name]?.trim() : undefined;
  return value || null;
}

const isProviderId = (value: unknown): value is AiProviderId => AI_PROVIDER_IDS.some((id) => id === value);

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function hasSecureStorage(): boolean {
  // No Linux sem keyring, o Electron cai no backend "basic_text", que não protege nada.
  const backend = process.platform === 'linux' ? safeStorage.getSelectedStorageBackend() : 'os';
  return safeStorage.isEncryptionAvailable() && backend !== 'basic_text';
}

function readStored(): StoredSettings {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(settingsFile(), 'utf-8'));
    if (isObject(parsed)) {
      const keys = isObject(parsed.encryptedKeys) ? parsed.encryptedKeys : {};
      return {
        providerId: isProviderId(parsed.providerId) ? parsed.providerId : DEFAULT_AI_PROVIDER,
        model: typeof parsed.model === 'string' ? parsed.model : '',
        encryptedKeys: Object.fromEntries(Object.entries(keys).filter(([id, v]) => isProviderId(id) && typeof v === 'string')),
      };
    }
  } catch {
    // Arquivo ausente na primeira execução: usa o padrão.
  }
  return { providerId: DEFAULT_AI_PROVIDER, model: '', encryptedKeys: {} };
}

function readKey(stored: StoredSettings, providerId: AiProviderId): string | null {
  const encrypted = stored.encryptedKeys[providerId];
  if (encrypted && hasSecureStorage()) {
    try {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'));
    } catch (error) {
      console.error('[aiSettings] não foi possível decifrar a chave salva:', error);
    }
  }
  return sessionKeys[providerId] ?? readEnvKey(providerId);
}

function toPublic(stored: StoredSettings): AiSettingsPublic {
  const providerId = stored.providerId;
  const storage = stored.encryptedKeys[providerId] && hasSecureStorage() ? 'cofre'
    : sessionKeys[providerId] ? 'sessao'
      : readEnvKey(providerId) ? 'ambiente' : null;
  return { providerId, model: stored.model, hasKey: readKey(stored, providerId) !== null, keyStorage: storage };
}

export function getPublicSettings(): AiSettingsPublic {
  return toPublic(readStored());
}

export function saveSettings(input: AiSettingsInput): AiSettingsPublic {
  const stored = readStored();
  stored.providerId = input.providerId;
  stored.model = input.model.trim().slice(0, MAX_MODEL_LENGTH);
  const apiKey = input.apiKey?.trim().slice(0, MAX_KEY_LENGTH);
  if (apiKey) {
    if (hasSecureStorage()) {
      stored.encryptedKeys[input.providerId] = safeStorage.encryptString(apiKey).toString('base64');
    } else {
      sessionKeys[input.providerId] = apiKey;
    }
  }
  fs.writeFileSync(settingsFile(), JSON.stringify(stored, null, 2), { mode: 0o600 });
  return toPublic(stored);
}

// Uso interno do main: configurações completas, com a chave, para criar o provedor.
export function getSettingsWithKey(): AiSettings | null {
  const stored = readStored();
  const apiKey = readKey(stored, stored.providerId);
  return apiKey ? { providerId: stored.providerId, model: stored.model, apiKey } : null;
}

export function isValidSettingsInput(value: unknown): value is AiSettingsInput {
  return isObject(value) && isProviderId(value.providerId) && typeof value.model === 'string' &&
    (value.apiKey === undefined || typeof value.apiKey === 'string');
}
