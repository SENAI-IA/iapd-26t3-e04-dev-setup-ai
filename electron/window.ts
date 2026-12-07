// Criação da janela principal do app.
import { BrowserWindow } from 'electron';
import path from 'node:path';

// URL do servidor do Vite (injetada pelo vite-plugin-electron em desenvolvimento).
const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

export function createWindow(): void {
  const window = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    title: 'DevSetup AI',
    webPreferences: {
      // preload: ponte segura entre o processo principal e a interface.
      preload: path.join(__dirname, 'preload.js'),
      // Segurança: o renderer não tem acesso direto ao Node.
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (VITE_DEV_SERVER_URL) {
    // Desenvolvimento: carrega do Vite (hot reload).
    window.loadURL(VITE_DEV_SERVER_URL);
    window.webContents.openDevTools();
  } else {
    // Produção: carrega o HTML buildado.
    window.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}
