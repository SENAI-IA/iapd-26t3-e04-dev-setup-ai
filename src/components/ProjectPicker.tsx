// Seletor de projeto Java: botão, resultado da seleção e mensagem de erro.
import type { SelectedProject } from '../../shared/types';

interface ProjectPickerProps {
  project: SelectedProject | null;
  selecting: boolean;
  error: string | null;
  onSelect: () => void;
}

function ProjectPicker({ project, selecting, error, onSelect }: ProjectPickerProps) {
  return (
    <div className="project-picker">
      <button
        type="button"
        className="btn btn--ghost project-picker__btn"
        onClick={onSelect}
        disabled={selecting}
      >
        {selecting ? 'Abrindo…' : project ? 'Trocar pasta' : 'Selecionar pasta do projeto'}
      </button>

      {error && (
        <p className="project-picker__error" role="alert">
          {error}
        </p>
      )}
      {project && (
        <div className="project-picker__result">
          <div className="project-picker__name">
            <span className="project-picker__folder" aria-hidden="true">
              📁
            </span>
            {project.name}
          </div>
          <code className="project-picker__path">{project.path}</code>
          <span
            className={`project-picker__badge project-picker__badge--${
              project.isMaven ? 'ok' : 'warn'
            }`}
          >
            {project.isMaven
              ? '✓ Projeto Maven (pom.xml encontrado)'
              : '⚠ pom.xml não encontrado nesta pasta. Escolha a pasta raiz de um projeto Maven para continuar.'}
          </span>
        </div>
      )}
    </div>
  );
}

export default ProjectPicker;
