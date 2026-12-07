// Handlers IPC do domínio "projeto". Finos: só delegam ao service.
import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc';
import { pickProject } from '../services/project';

export function registerProjectHandlers(): void {
  ipcMain.handle(IPC.PROJECT_SELECT, () => pickProject());
}
