// Processo principal: apenas ciclo de vida do app.
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { createWindow } from './window';
import { registerProjectHandlers } from './ipc/project';
import { registerMachineHandlers } from './ipc/machine';
import { registerPlanHandlers } from './ipc/plan';
import { registerExecutionHandlers } from './ipc/execution';

// Carrega o .env com a chave padrão de IA. Sem o arquivo, o app segue e pede a chave na tela.
// Em desenvolvimento vem da raiz do repositório; empacotado, da pasta de dados do app
// (~/.config/DevSetup AI/.env), porque a pasta de onde o AppImage é aberto varia.
const ENV_FILE = app.isPackaged ? path.join(app.getPath('userData'), '.env') : '.env';
try {
  process.loadEnvFile(ENV_FILE);
} catch {
  // .env é opcional.
}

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
