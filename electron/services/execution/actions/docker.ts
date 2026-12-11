// Ação docker.composeUp: sobe os containers de um compose do próprio projeto (ex.: só o banco, com a
// porta publicada para a aplicação no IntelliJ). O arquivo vem da IA só como nome e precisa existir na raiz.
import fs from 'node:fs';
import os from 'node:os';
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

// "3307:3306" → porta no host e no container. O formato já passou pela regra do catálogo.
function publishedPorts(step: PlanStep): { host: string; container: string } | null {
  const publish = paramValue(step.params, 'publish');
  const [host, container] = publish.split(':');
  return publish ? { host, container } : null;
}

// A porta entra por um compose extra, fora do projeto: o compose.yaml do dev não muda.
// Só em 127.0.0.1, para o banco não ficar exposto na rede.
function writePublishOverride(service: string, ports: { host: string; container: string }): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devsetup-compose-'));
  const file = path.join(dir, 'ports.yaml');
  fs.writeFileSync(file, `services:\n  ${service}:\n    ports:\n      - "127.0.0.1:${ports.host}:${ports.container}"\n`);
  return file;
}

async function isPublished(file: string, service: string, ports: { host: string; container: string }): Promise<boolean> {
  const { code, output } = await runQuick('docker', ['compose', '-f', file, 'port', service, ports.container]);
  return code === 0 && output.trim().split('\n').includes(`127.0.0.1:${ports.host}`);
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
    const ports = publishedPorts(step);
    const allRunning = expected.length > 0 && expected.every((s) => running.includes(s));
    return allRunning && (!ports || await isPublished(file, service, ports));
  },
  run: async (step, ctx) => {
    const file = composeFile(step, ctx);
    if (!file) {
      return { ok: false, message: `O arquivo "${paramValue(step.params, 'file')}" não existe na raiz do projeto.` };
    }
    const service = paramValue(step.params, 'service');
    const ports = publishedPorts(step);
    const override = ports && service ? ['-f', writePublishOverride(service, ports)] : [];
    if (ports) {
      ctx.output(`Publicando a porta ${ports.container} do serviço ${service} em 127.0.0.1:${ports.host}.`);
    }
    const result = toRunResult(await runTracked(ctx, {
      file: 'docker', args: ['compose', '-f', file, ...override, 'up', '-d', ...(service ? [service] : [])],
      cwd: ctx.projectPath, timeoutMs: COMPOSE_TIMEOUT_MS,
    }));
    if (!result.ok && /permission denied/i.test(result.message)) {
      return { ok: false, message: `${result.message} Sem acesso ao Docker: entre no grupo docker e faça logout/login.` };
    }
    return result;
  },
};
