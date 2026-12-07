// Preload: ponte segura entre renderer e main, via contextBridge.
// Tudo que a interface pode pedir ao sistema é exposto aqui, de forma explícita.
import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc';
import type { DevSetupApi } from '../shared/types';

const api: DevSetupApi = {
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  },
  selectProject: () => ipcRenderer.invoke(IPC.PROJECT_SELECT),
};

contextBridge.exposeInMainWorld('devSetup', api);
