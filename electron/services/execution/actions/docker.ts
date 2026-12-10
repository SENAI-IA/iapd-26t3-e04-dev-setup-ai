// Ação docker.composeUp: sobe os containers de um compose do próprio projeto (ex.: o banco).
// O arquivo vem da IA só como nome; aqui ele precisa ser um arquivo comum na raiz do projeto.
import fs from 'node:fs';
import path from 'node:path';
import { paramValue } from '../../../../shared/catalog';
import type { PlanStep } from '../../../../shared/plan';
import { runQuick } from '../process';
import { runTracked, toRunResult, type ActionHandler, type ExecContext } from './types';

// Primeira subida baixa imagens: o limite cobre uma rede lenta.
const COMPOSE_TIMEOUT_MS = 10 * 60_000;

function composeFile(step: PlanStep, ctx: ExecContext): string | null {
  const name = paramValue(step.params, 'file');
  if (!name || path.basename(name) !== name) {
    return null;
  }
  const file = path.join(ctx.projectPath, name);
  try {
    return fs.lstatSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

async function composeServices(file: string, extra: string[]): Promise<string[]> {
  const { code, output } = await runQuick('docker', ['compose', '-f', file, ...extra]);
  return code === 0 ? output.split('\n').map((s) => s.trim()).filter(Boolean) : [];
}

export const dockerComposeUp: ActionHandler = {
  check: async (step, ctx) => {
    const file = composeFile(step, ctx);
    if (!file) {
      return false;
    }
    const running = await composeServices(file, ['ps', '--services', '--status', 'running']);
    const service = paramValue(step.params, 'service');
    const expected = service ? [service] : await composeServices(file, ['config', '--services']);
    return expected.length > 0 && expected.every((s) => running.includes(s));
  },
  run: async (step, ctx) => {
    const file = composeFile(step, ctx);
    if (!file) {
      return { ok: false, message: `O arquivo "${paramValue(step.params, 'file')}" não existe na raiz do projeto.` };
    }
    const service = paramValue(step.params, 'service');
    const result = toRunResult(await runTracked(ctx, {
      file: 'docker', args: ['compose', '-f', file, 'up', '-d', ...(service ? [service] : [])],
      cwd: ctx.projectPath, timeoutMs: COMPOSE_TIMEOUT_MS,
    }));
    if (!result.ok && /permission denied/i.test(result.message)) {
      return { ok: false, message: `${result.message} Sem acesso ao Docker: entre no grupo docker e faça logout/login.` };
    }
    return result;
  },
};
