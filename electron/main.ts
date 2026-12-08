// Processo principal: apenas ciclo de vida do app.
import { app, BrowserWindow } from 'electron';
import { createWindow } from './window';
import { registerProjectHandlers } from './ipc/project';
import { registerMachineHandlers } from './ipc/machine';
import { registerPlanHandlers } from './ipc/plan';
import { registerExecutionHandlers } from './ipc/execution';

registerProjectHandlers();
registerMachineHandlers();
registerPlanHandlers();
registerExecutionHandlers();

// O app só pode criar janelas após o Electron estar pronto.
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    // No macOS é comum recriar a janela ao clicar no ícone do dock.
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Encerra o app quando todas as janelas forem fechadas (exceto no macOS).
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
