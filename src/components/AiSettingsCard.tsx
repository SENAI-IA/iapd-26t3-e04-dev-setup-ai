// Cartão "Provedor de IA": provedor, modelo e chave. A chave digitada vai ao main e não volta.
import { useState, type FormEvent } from 'react';
import { AI_PROVIDER_IDS, AI_PROVIDER_PRESETS, type AiProviderId } from '../../shared/aiProviders';
import type { AiSettingsInput, AiSettingsPublic } from '../../shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert } from './feedback';

interface AiSettingsCardProps {
  settings: AiSettingsPublic;
  saving: boolean;
  error: string | null;
  onSave: (input: AiSettingsInput) => void;
}

const STORAGE_TEXT = { cofre: 'Chave salva no cofre do sistema.', sessao: 'Chave só nesta sessão (o sistema não tem cofre seguro).', ambiente: 'Usando a chave padrão do arquivo .env.' };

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
    <Card className="bg-background/40 shadow-none">
      <form onSubmit={submit} aria-label="Provedor de IA" className="contents">
        <CardHeader>
          <CardTitle className="text-base">Provedor de IA</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="ai-provider">Provedor</Label>
            <Select value={providerId} onValueChange={(value) => setProviderId(AI_PROVIDER_IDS.find((id) => id === value) ?? providerId)}>
              <SelectTrigger id="ai-provider" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {AI_PROVIDER_IDS.map((id) => <SelectItem key={id} value={id}>{AI_PROVIDER_PRESETS[id].label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ai-model">Modelo</Label>
            <Input id="ai-model" value={model} placeholder={preset.defaultModel} onChange={(e) => setModel(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ai-key">Chave de API</Label>
            <Input id="ai-key" type="password" autoComplete="off" value={apiKey}
              placeholder={settings.hasKey && providerId === settings.providerId ? '•••••• (salva)' : 'Cole a chave aqui'}
              onChange={(e) => setApiKey(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Gere a chave em <code>{preset.apiKeyUrl}</code>
              {settings.keyStorage && <> · {STORAGE_TEXT[settings.keyStorage]}</>}
            </p>
          </div>
          {error && <Alert>{error}</Alert>}
        </CardContent>
        <CardFooter>
          <Button variant="outline" type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export default AiSettingsCard;
