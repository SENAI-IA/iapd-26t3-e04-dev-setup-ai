import type { SelectedProject } from '../types';

interface ProjectPickerProps {
  project: SelectedProject | null;
  selecting: boolean;
  onSelect: () => void;
}

// Seletor de projeto Java (diálogo nativo do Electron via App).
function ProjectPicker({ project, selecting, onSelect }: ProjectPickerProps) {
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
              : '⚠ pom.xml não encontrado nesta pasta'}
          </span>
        </div>
      )}
    </div>
  );
}

export default ProjectPicker;
