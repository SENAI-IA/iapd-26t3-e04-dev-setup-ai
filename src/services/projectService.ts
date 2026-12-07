// Única porta do renderer para a seleção de projeto (window.devSetup).
// Converte falhas do IPC em resultado tipado, sem lançar exceção.
import type { SelectedProject } from '../../shared/types';

export type SelectProjectResult =
  | { ok: true; project: SelectedProject | null } // null = usuário cancelou
  | { ok: false; message: string };

export async function selectProject(): Promise<SelectProjectResult> {
  try {
    const project = await window.devSetup.selectProject();
    return { ok: true, project };
  } catch {
    return { ok: false, message: 'Não foi possível abrir a seleção de pasta. Tente novamente.' };
  }
}
