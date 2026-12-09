// Preload: ponte segura entre renderer e main, via contextBridge.
// Tudo que a interface pode pedir ao sistema é exposto aqui, de forma explícita.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC } from '../shared/ipc';
import type { ExecEvent } from '../shared/execution';
import type { RunEvent } from '../shared/run';
import type { DevSetupApi, Unsubscribe } from '../shared/types';

// Assina um canal de eventos do main e devolve a função que cancela a assinatura.
function subscribe<T>(channel: string, listener: (event: T) => void): Unsubscribe {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const api: DevSetupApi = {
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  selectProject: () => ipcRenderer.invoke(IPC.PROJECT_SELECT),
  ide: {
    check: () => ipcRenderer.invoke(IPC.IDE_CHECK),
    openProject: () => ipcRenderer.invoke(IPC.IDE_OPEN_PROJECT),
  },
  scan: {
    run: () => ipcRenderer.invoke(IPC.SCAN_RUN),
  },
  ai: {
    getSettings: () => ipcRenderer.invoke(IPC.AI_SETTINGS_GET),
    saveSettings: (input) => ipcRenderer.invoke(IPC.AI_SETTINGS_SAVE, input),
  },
  plan: {
    preview: () => ipcRenderer.invoke(IPC.PLAN_PREVIEW),
    generate: () => ipcRenderer.invoke(IPC.PLAN_GENERATE),
    approve: (planId, enabledStepIds) => ipcRenderer.invoke(IPC.PLAN_APPROVE, planId, enabledStepIds),
  },
  exec: {
    start: (planId) => ipcRenderer.invoke(IPC.EXEC_START, planId),
    retry: (stepId) => ipcRenderer.invoke(IPC.EXEC_RETRY, stepId),
    skip: (stepId) => ipcRenderer.invoke(IPC.EXEC_SKIP, stepId),
    confirm: (stepId) => ipcRenderer.invoke(IPC.EXEC_CONFIRM, stepId),
    submitEnv: (stepId, values) => ipcRenderer.invoke(IPC.EXEC_SUBMIT_ENV, stepId, values),
    cancel: () => ipcRenderer.invoke(IPC.EXEC_CANCEL),
    fixPreview: (stepId) => ipcRenderer.invoke(IPC.EXEC_FIX_PREVIEW, stepId),
    fixGenerate: (stepId) => ipcRenderer.invoke(IPC.EXEC_FIX_GENERATE, stepId),
    fixApply: (planId, enabledStepIds) => ipcRenderer.invoke(IPC.EXEC_FIX_APPLY, planId, enabledStepIds),
    onEvent: (listener) => subscribe<ExecEvent>(IPC.EXEC_EVENT, listener),
  },
  run: {
    start: () => ipcRenderer.invoke(IPC.RUN_START),
    startTerminal: () => ipcRenderer.invoke(IPC.RUN_START_TERMINAL),
    stopTerminal: () => ipcRenderer.invoke(IPC.RUN_STOP_TERMINAL),
    openUrl: (url) => ipcRenderer.invoke(IPC.RUN_OPEN_URL, url),
    onEvent: (listener) => subscribe<RunEvent>(IPC.RUN_EVENT, listener),
  },
  fix: {
    status: () => ipcRenderer.invoke(IPC.FIX_STATUS),
    preview: () => ipcRenderer.invoke(IPC.FIX_PREVIEW),
    generate: () => ipcRenderer.invoke(IPC.FIX_GENERATE),
  },
  openLogs: () => ipcRenderer.invoke(IPC.LOGS_OPEN),
};

contextBridge.exposeInMainWorld('devSetup', api);
