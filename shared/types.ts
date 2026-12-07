// Contrato main <-> renderer: tipos que atravessam a ponte IPC.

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

// API exposta em window.devSetup pelo preload.
export interface DevSetupApi {
  versions: RuntimeVersions;
  // Abre o diálogo nativo; resolve com o projeto ou null se o usuário cancelar.
  selectProject: () => Promise<SelectedProject | null>;
}
