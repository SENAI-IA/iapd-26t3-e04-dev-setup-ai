// Cartão "Provedor de IA": provedor, modelo e chave. A chave digitada vai ao main e não volta.
import { useState, type FormEvent } from 'react';
import { AI_PROVIDER_IDS, AI_PROVIDER_PRESETS, type AiProviderId } from '../../shared/aiProviders';
import type { AiSettingsInput, AiSettingsPublic } from '../../shared/types';
import { Alert } from './ui';

interface AiSettingsCardProps {
  settings: AiSettingsPublic;
  saving: boolean;
  error: string | null;
  onSave: (input: AiSettingsInput) => void;
}

const STORAGE_TEXT = { cofre: 'Chave salva no cofre do sistema.', sessao: 'Chave só nesta sessão (o sistema não tem cofre seguro).' };

function AiSettingsCard({ settings, saving, error, onSave }: AiSettingsCardProps) {
  const [providerId, setProviderId] = useState<AiProviderId>(settings.providerId);
  const [model, setModel] = useState(settings.model);
  const [apiKey, setApiKey] = useState('');
  const preset = AI_PROVIDER_PRESETS[providerId];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({ providerId, model, apiKey: apiKey || undefined });
    setApiKey('');
  };

  return (
    <form className="card" onSubmit={submit} aria-label="Provedor de IA">
      <h3 className="card__title">Provedor de IA</h3>
      <label className="field">
        <span>Provedor</span>
        <select value={providerId} onChange={(e) => setProviderId(AI_PROVIDER_IDS.find((id) => id === e.target.value) ?? providerId)}>
          {AI_PROVIDER_IDS.map((id) => <option key={id} value={id}>{AI_PROVIDER_PRESETS[id].label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Modelo</span>
        <input value={model} placeholder={preset.defaultModel} onChange={(e) => setModel(e.target.value)} />
      </label>
      <label className="field">
        <span>Chave de API</span>
        <input type="password" autoComplete="off" value={apiKey} placeholder={settings.hasKey && providerId === settings.providerId ? '•••••• (salva)' : 'Cole a chave aqui'}
          onChange={(e) => setApiKey(e.target.value)} />
      </label>
      <p className="muted">Gere a chave em <code>{preset.apiKeyUrl}</code></p>
      {settings.keyStorage && <p className="muted">{STORAGE_TEXT[settings.keyStorage]}</p>}
      {error && <Alert>{error}</Alert>}
      <button type="submit" className="btn btn--ghost" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
    </form>
  );
}

export default AiSettingsCard;
