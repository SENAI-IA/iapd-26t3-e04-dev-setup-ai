// Lê os fatos do projeto escolhido (project_reader.py) e guarda os valores locais longe da IA.
import type { ProjectFacts, ProjectLocalDefaults } from '../../../shared/project';
import type { ScriptErrorCode } from '../../../shared/ide';
import { getSelectedProjectPath } from '../project';
import { runPythonScript } from '../python';
import { isProjectReaderOutput } from '../validation';

const READER_TIMEOUT_MS = 20_000;

let localDefaults: ProjectLocalDefaults = { databaseUrl: null };
let lastFacts: ProjectFacts | null = null;

export type FactsResult =
  | { ok: true; facts: ProjectFacts }
  | { ok: false; error: ScriptErrorCode | 'missing-context'; message: string };

export async function readProjectFacts(): Promise<FactsResult> {
  const projectPath = getSelectedProjectPath();
  if (!projectPath) {
    return { ok: false, error: 'missing-context', message: 'Selecione o projeto no passo 1.' };
  }
  const result = await runPythonScript('project_reader.py', [projectPath], {
    timeoutMs: READER_TIMEOUT_MS,
    label: 'A leitura do projeto',
  });
  if (!result.ok) {
    return result;
  }
  if (!isProjectReaderOutput(result.data)) {
    return { ok: false, error: 'invalid-output', message: 'A leitura do projeto retornou dados inesperados.' };
  }
  localDefaults = result.data.localDefaults;
  lastFacts = result.data.facts;
  return { ok: true, facts: lastFacts };
}

export function getLastFacts(): ProjectFacts | null {
  return lastFacts;
}

export function getLocalDefaults(): ProjectLocalDefaults {
  return localDefaults;
}
