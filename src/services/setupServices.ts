// Única porta do renderer para os passos 2 a 7 (window.devSetup). Cada função devolve
// resultado tipado; falha da ponte vira { ok: false, message }.
import type { ExecCommandResponse, ExecEvent } from '../../shared/execution';
import type { IdeCheckResponse, IdeOpenResponse } from '../../shared/ide';
import type { ApproveResponse, PlanResponse, PreviewResponse } from '../../shared/plan';
import type { FixStatus, RunCommandResponse, RunEvent } from '../../shared/run';
import type { ScanResponse } from '../../shared/scan';
import type { AiSettingsInput, AiSettingsPublic, Unsubscribe } from '../../shared/types';
import { callBridge, type BridgeFailure } from './bridge';

const bridge = () => window.devSetup;

export const ideService = {
  check: (): Promise<IdeCheckResponse | BridgeFailure> => callBridge(() => bridge().ide.check()),
  openProject: (): Promise<IdeOpenResponse | BridgeFailure> => callBridge(() => bridge().ide.openProject()),
};

export const scanService = {
  run: (): Promise<ScanResponse | BridgeFailure> => callBridge(() => bridge().scan.run()),
};

export const aiSettingsService = {
  get: (): Promise<AiSettingsPublic | BridgeFailure> => callBridge(() => bridge().ai.getSettings()),
  save: (input: AiSettingsInput): Promise<AiSettingsPublic | BridgeFailure> => callBridge(() => bridge().ai.saveSettings(input)),
};

export const planService = {
  preview: (): Promise<PreviewResponse | BridgeFailure> => callBridge(() => bridge().plan.preview()),
  generate: (): Promise<PlanResponse | BridgeFailure> => callBridge(() => bridge().plan.generate()),
  approve: (planId: string, stepIds: string[]): Promise<ApproveResponse | BridgeFailure> =>
    callBridge(() => bridge().plan.approve(planId, stepIds)),
};

export const executionService = {
  start: (planId: string): Promise<ExecCommandResponse | BridgeFailure> => callBridge(() => bridge().exec.start(planId)),
  retry: (stepId: string) => callBridge(() => bridge().exec.retry(stepId)),
  skip: (stepId: string) => callBridge(() => bridge().exec.skip(stepId)),
  confirm: (stepId: string) => callBridge(() => bridge().exec.confirm(stepId)),
  submitEnv: (stepId: string, values: Record<string, string>) => callBridge(() => bridge().exec.submitEnv(stepId, values)),
  cancel: () => callBridge(() => bridge().exec.cancel()),
  fixPreview: (stepId: string): Promise<PreviewResponse | BridgeFailure> => callBridge(() => bridge().exec.fixPreview(stepId)),
  fixGenerate: (stepId: string): Promise<PlanResponse | BridgeFailure> => callBridge(() => bridge().exec.fixGenerate(stepId)),
  fixApply: (planId: string, stepIds: string[]) => callBridge(() => bridge().exec.fixApply(planId, stepIds)),
  onEvent: (listener: (event: ExecEvent) => void): Unsubscribe => bridge().exec.onEvent(listener),
};

export const runService = {
  start: (): Promise<RunCommandResponse | BridgeFailure> => callBridge(() => bridge().run.start()),
  startTerminal: () => callBridge(() => bridge().run.startTerminal()),
  stopTerminal: () => callBridge(() => bridge().run.stopTerminal()),
  openUrl: (url: string) => callBridge(() => bridge().run.openUrl(url)),
  onEvent: (listener: (event: RunEvent) => void): Unsubscribe => bridge().run.onEvent(listener),
};

export const fixService = {
  status: (): Promise<FixStatus | BridgeFailure> => callBridge(() => bridge().fix.status()),
  preview: (): Promise<PreviewResponse | BridgeFailure> => callBridge(() => bridge().fix.preview()),
  generate: (): Promise<PlanResponse | BridgeFailure> => callBridge(() => bridge().fix.generate()),
};

export const logsService = {
  open: () => callBridge(async () => { await bridge().openLogs(); return { ok: true as const }; }),
};
