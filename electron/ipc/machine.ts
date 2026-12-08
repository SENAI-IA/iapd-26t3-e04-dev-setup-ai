// Handlers IPC dos passos 2 (IntelliJ) e 3 (varredura). Finos: só delegam ao service.
import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc';
import { checkIde, openProjectInIde } from '../services/ide';
import { runScan } from '../services/scan';

export function registerMachineHandlers(): void {
  ipcMain.handle(IPC.IDE_CHECK, () => checkIde());
  ipcMain.handle(IPC.IDE_OPEN_PROJECT, () => openProjectInIde());
  ipcMain.handle(IPC.SCAN_RUN, () => runScan());
}
