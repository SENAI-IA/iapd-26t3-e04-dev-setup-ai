// Ações do SDKMAN: instalar um SDK e definir a versão padrão, sem sudo.
// Candidato e versão entram como argumentos posicionais ($1, $2), nunca no texto do script.
import fs from 'node:fs';
import path from 'node:path';
import { paramValue } from '../../../../shared/catalog';
import type { PlanStep } from '../../../../shared/plan';
import { runTracked, toRunResult, type ActionHandler, type ExecContext } from './types';

const INSTALL_TIMEOUT_MS = 15 * 60_000;
const SDK_SCRIPT = 'source "$HOME/.sdkman/bin/sdkman-init.sh" && sdk "$1" "$2" "$3"';

const candidateDir = (step: PlanStep, ctx: ExecContext) =>
  path.join(ctx.home, '.sdkman/candidates', paramValue(step.params, 'candidate'), paramValue(step.params, 'version'));

async function sdk(command: 'install' | 'default', step: PlanStep, ctx: ExecContext) {
  const candidate = paramValue(step.params, 'candidate');
  const version = paramValue(step.params, 'version');
  const result = await runTracked(ctx, {
    file: 'bash',
    args: ['-c', SDK_SCRIPT, '_', command, candidate, version],
    // "n": não tornar padrão ao instalar (sdkman_auto_answer=false pergunta).
    stdin: 'n\n',
    env: { ...process.env, sdkman_colour_enable: 'false' },
    timeoutMs: INSTALL_TIMEOUT_MS,
  });
  return toRunResult(result);
}

export const sdkmanInstall: ActionHandler = {
  check: async (step, ctx) => fs.existsSync(path.join(candidateDir(step, ctx), 'bin')),
  run: (step, ctx) => sdk('install', step, ctx),
};

export const sdkmanSetDefault: ActionHandler = {
  check: async (step, ctx) => {
    const current = path.join(ctx.home, '.sdkman/candidates', paramValue(step.params, 'candidate'), 'current');
    try {
      return fs.realpathSync(current) === fs.realpathSync(candidateDir(step, ctx));
    } catch {
      return false;
    }
  },
  run: (step, ctx) => sdk('default', step, ctx),
};
