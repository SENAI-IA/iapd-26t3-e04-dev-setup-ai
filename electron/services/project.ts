// Regra de sistema dos projetos: diálogo de pasta e detecção de pom.xml.
// A pasta escolhida fica guardada aqui; os outros passos nunca recebem caminho do renderer.
import { dialog } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import type { SelectedProject } from '../../shared/types';

let selectedProjectPath: string | null = null;

// Descreve a pasta informada (nome e se é um projeto Maven).
export function inspectProject(projectPath: string): SelectedProject {
  return {
    path: projectPath,
    name: path.basename(projectPath),
    isMaven: fs.existsSync(path.join(projectPath, 'pom.xml')),
  };
}

// Abre o diálogo nativo e devolve o projeto escolhido, ou null se cancelado.
export async function pickProject(): Promise<SelectedProject | null> {
  const result = await dialog.showOpenDialog({
    title: 'Selecione a pasta do projeto Java',
    properties: ['openDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  selectedProjectPath = result.filePaths[0];
  return inspectProject(selectedProjectPath);
}

// Última pasta escolhida no diálogo (fonte confiável para os outros serviços).
export function getSelectedProjectPath(): string | null {
  return selectedProjectPath;
}
