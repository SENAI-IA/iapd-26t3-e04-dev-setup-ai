// Estado da seleção de projeto: projeto atual, carregamento e erro.
import { useState } from 'react';
import type { SelectedProject } from '../../shared/types';
import { selectProject } from '../services/projectService';

export function useProjectSelection() {
  const [project, setProject] = useState<SelectedProject | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const select = async () => {
    setSelecting(true);
    setError(null);
    const result = await selectProject();
    setSelecting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }
    // Cancelar o diálogo mantém o projeto anterior.
    if (result.project) {
      setProject(result.project);
    }
  };

  return { project, selecting, error, select };
}
