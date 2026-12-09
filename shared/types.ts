// Contrato main <-> renderer: tipos que atravessam a ponte IPC e a API window.devSetup.
import type { AiProviderId } from './aiProviders';
import type { ExecCommandResponse, ExecEvent } from './execution';
import type { IdeCheckResponse, IdeOpenResponse } from './ide';
import type { ApproveResponse, PlanResponse, PreviewResponse } from './plan';
import type { FixStatus, RunCommandResponse, RunEvent } from './run';
import type { ScanResponse } from './scan';

export interface SelectedProject {
  path: string;
  name: string;
  isMaven: boolean;
}

export interface RuntimeVersions {
  node: string;
  chrome: string;
  electron: string;
}

// O que a tela sabe das configurações de IA. A chave nunca sai do main.
export interface AiSettingsPublic {
  providerId: AiProviderId;
  model: string;                     // vazio = modelo padrão do preset
  hasKey: boolean;
  keyStorage: 'cofre' | 'sessao' | 'ambiente' | null;
}

export interface AiSettingsInput {
  providerId: AiProviderId;
  model: string;
  apiKey?: string;                   // ausente = manter a chave atual
}

export type Unsubscribe = () => void;

// API exposta em window.devSetup pelo preload.
export interface DevSetupApi {
  versions: RuntimeVersions;
  // Abre o diálogo nativo; resolve com o projeto ou null se o usuário cancelar.
  selectProject: () => Promise<SelectedProject | null>;
  ide: {
    check: () => Promise<IdeCheckResponse>;
    openProject: () => Promise<IdeOpenResponse>;
  };
  scan: {
    run: () => Promise<ScanResponse>;
  };
  ai: {
    getSettings: () => Promise<AiSettingsPublic>;
    saveSettings: (input: AiSettingsInput) => Promise<AiSettingsPublic>;
  };
  plan: {
    preview: () => Promise<PreviewResponse>;
    generate: () => Promise<PlanResponse>;
    approve: (planId: string, enabledStepIds: string[]) => Promise<ApproveResponse>;
  };
  exec: {
    start: (planId: string) => Promise<ExecCommandResponse>;
    retry: (stepId: string) => Promise<ExecCommandResponse>;
    skip: (stepId: string) => Promise<ExecCommandResponse>;
    confirm: (stepId: string) => Promise<ExecCommandResponse>;
    submitEnv: (stepId: string, values: Record<string, string>) => Promise<ExecCommandResponse>;
    cancel: () => Promise<ExecCommandResponse>;
    fixPreview: (stepId: string) => Promise<PreviewResponse>;
    fixGenerate: (stepId: string) => Promise<PlanResponse>;
    fixApply: (planId: string, enabledStepIds: string[]) => Promise<ExecCommandResponse>;
    onEvent: (listener: (event: ExecEvent) => void) => Unsubscribe;
  };
  run: {
    start: () => Promise<RunCommandResponse>;
    startTerminal: () => Promise<RunCommandResponse>;
    stopTerminal: () => Promise<RunCommandResponse>;
    openUrl: (url: string) => Promise<RunCommandResponse>;
    onEvent: (listener: (event: RunEvent) => void) => Unsubscribe;
  };
  fix: {
    status: () => Promise<FixStatus>;
    preview: () => Promise<PreviewResponse>;
    generate: () => Promise<PlanResponse>;
  };
  openLogs: () => Promise<void>;
}
