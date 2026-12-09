// Seletor de projeto Java: botão, resultado da seleção e mensagem de erro.
import { CircleCheck, Folder, FolderOpen, TriangleAlert } from 'lucide-react';
import type { SelectedProject } from '../../shared/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from './feedback';

interface ProjectPickerProps {
  project: SelectedProject | null;
  selecting: boolean;
  error: string | null;
  onSelect: () => void;
}

function ProjectPicker({ project, selecting, error, onSelect }: ProjectPickerProps) {
  return (
    <div className="flex flex-col items-start gap-4">
      <Button type="button" variant={project ? 'outline' : 'default'} onClick={onSelect} disabled={selecting}>
        <FolderOpen />
        {selecting ? 'Abrindo…' : project ? 'Trocar pasta' : 'Selecionar pasta do projeto'}
      </Button>

      {error && <Alert>{error}</Alert>}
      {project && (
        <div className="flex w-full flex-col gap-3 rounded-lg border bg-background/40 p-4">
          <div className="flex items-center gap-2 font-medium">
            <Folder className="size-4 text-muted-foreground" aria-hidden="true" />
            {project.name}
          </div>
          <code className="rounded-md bg-muted px-3 py-2 font-mono text-xs break-all text-muted-foreground">
            {project.path}
          </code>
          {project.isMaven ? (
            <Badge variant="outline" className="gap-1.5 self-start border-success/40 text-success">
              <CircleCheck /> Projeto Maven (pom.xml encontrado)
            </Badge>
          ) : (
            <p className="flex items-start gap-2 text-sm text-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              pom.xml não encontrado nesta pasta. Escolha a pasta raiz de um projeto Maven para continuar.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default ProjectPicker;
