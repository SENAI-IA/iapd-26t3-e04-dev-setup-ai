// Passo 2: verifica o IntelliJ para o projeto escolhido e abre o projeto na IDE.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import type { IdeCheckResponse, IdeCheckResult, IdeOpenResponse } from '../../shared/ide';
import { getSelectedProjectPath } from './project';
import { runPythonScript } from './python';
import { isIdeCheckResult } from './validation';

const IDE_CHECK_TIMEOUT_MS = 15_000;
const NO_PROJECT = 'Selecione o projeto no passo 1 antes de continuar.';

let lastCheck: IdeCheckResult | null = null;

export async function checkIde(): Promise<IdeCheckResponse> {
  const projectPath = getSelectedProjectPath();
  if (!projectPath) {
    return { ok: false, error: 'no-project', message: NO_PROJECT };
  }
  const result = await runPythonScript('ide_check.py', [projectPath], {
    timeoutMs: IDE_CHECK_TIMEOUT_MS,
    label: 'A verificação do IntelliJ',
  });
  if (!result.ok) {
    return result;
  }
  if (!isIdeCheckResult(result.data)) {
    console.error('[ide] resultado fora do contrato:', result.data);
    return { ok: false, error: 'invalid-output', message: 'A verificação do IntelliJ retornou dados inesperados.' };
  }
  lastCheck = result.data;
  return { ok: true, data: lastCheck };
}

// Usa o launcher e a pasta guardados no main; o renderer não informa caminho nenhum.
export function openProjectInIde(): IdeOpenResponse {
  const projectPath = getSelectedProjectPath();
  if (!projectPath) {
    return { ok: false, error: 'no-project', message: NO_PROJECT };
  }
  const launcher = lastCheck?.installed?.launcher;
  if (!launcher || !fs.existsSync(launcher)) {
    return { ok: false, error: 'not-installed', message: 'Verifique o IntelliJ antes de abrir o projeto.' };
  }
  try {
    spawn(launcher, [projectPath], { detached: true, stdio: 'ignore' }).unref();
    return { ok: true };
  } catch (error) {
    console.error('[ide] falha ao abrir o IntelliJ:', error);
    return { ok: false, error: 'launch-failed', message: 'Não foi possível abrir o IntelliJ.' };
  }
}

export function getLastIdeCheck(): IdeCheckResult | null {
  return lastCheck;
}
