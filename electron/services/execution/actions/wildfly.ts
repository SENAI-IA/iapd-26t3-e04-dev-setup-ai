// Ação wildfly.download: baixa do GitHub, confere o SHA-1 publicado e extrai em ~/dev/server.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { paramValue } from '../../../../shared/catalog';
import { runTracked, toRunResult, type ActionHandler, type ExecContext } from './types';

const RELEASES_URL = 'https://github.com/wildfly/wildfly/releases/download';
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000;
const EXTRACT_TIMEOUT_MS = 5 * 60_000;
const PROGRESS_STEP_PERCENT = 10;

const serverDir = (ctx: ExecContext) => path.join(ctx.home, 'dev/server');
const installDir = (version: string, ctx: ExecContext) => path.join(serverDir(ctx), `wildfly-${version}`);

async function download(url: string, file: string, ctx: ExecContext): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status} ao baixar ${url}`);
  }
  const total = Number(response.headers.get('content-length') ?? 0);
  const hash = createHash('sha1');
  const out = fs.createWriteStream(file);
  let received = 0;
  let nextReport = PROGRESS_STEP_PERCENT;
  const reader = response.body.getReader();
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const bytes = Buffer.from(chunk.value);
    hash.update(bytes);
    out.write(bytes);
    received += bytes.length;
    if (total && (received / total) * 100 >= nextReport) {
      ctx.output(`Download: ${nextReport}%`);
      nextReport += PROGRESS_STEP_PERCENT;
    }
  }
  await new Promise((resolve) => out.end(resolve));
  return hash.digest('hex');
}

async function expectedSha1(url: string): Promise<string> {
  const response = await fetch(`${url}.sha1`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error('Checksum do WildFly não encontrado.');
  }
  return (await response.text()).trim().split(/\s+/)[0].toLowerCase();
}

export const wildflyDownload: ActionHandler = {
  check: async (step, ctx) => {
    const dir = installDir(paramValue(step.params, 'version'), ctx);
    return fs.existsSync(path.join(dir, 'jboss-modules.jar'));
  },
  run: async (step, ctx) => {
    const version = paramValue(step.params, 'version');
    const url = `${RELEASES_URL}/${version}/wildfly-${version}.tar.gz`;
    const file = path.join(os.tmpdir(), `wildfly-${version}.tar.gz`);
    try {
      ctx.output(`Baixando ${url}`);
      const [actual, expected] = await Promise.all([download(url, file, ctx), expectedSha1(url)]);
      if (actual !== expected) {
        return { ok: false, message: 'O SHA-1 do arquivo baixado não confere. Download descartado.' };
      }
      ctx.output('SHA-1 conferido.');
      fs.mkdirSync(serverDir(ctx), { recursive: true });
      return toRunResult(await runTracked(ctx, { file: 'tar', args: ['-xzf', file, '-C', serverDir(ctx)], timeoutMs: EXTRACT_TIMEOUT_MS }));
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'Falha ao baixar o WildFly.' };
    } finally {
      fs.rmSync(file, { force: true });
    }
  },
};
