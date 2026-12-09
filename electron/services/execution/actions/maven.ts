// Ação maven.installSettings: copia o docker/settings.xml do projeto para ~/.m2/settings.xml,
// como o README do SGN3 manda. O destino é um arquivo do usuário fora do projeto: ganha backup antes.
import fs from 'node:fs';
import path from 'node:path';
import type { ActionHandler, ExecContext } from './types';

const SOURCE_RELATIVE_PATH = path.join('docker', 'settings.xml');
const MIRROR_URL_PATTERN = /<url>\s*([^<\s]+)\s*<\/url>/g;

const sourceFile = (ctx: ExecContext) => path.join(ctx.projectPath, SOURCE_RELATIVE_PATH);
const targetFile = (ctx: ExecContext) => path.join(ctx.home, '.m2', 'settings.xml');

// Ignora espaços e quebras de linha: só o conteúdo importa para dizer que os arquivos são iguais.
function readNormalized(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf-8').replace(/\s+/g, '');
  } catch {
    return null;
  }
}

// Link simbólico no projeto poderia apontar para outro arquivo do usuário: só aceita arquivo comum.
function isRegularFile(file: string): boolean {
  try {
    return fs.lstatSync(file).isFile();
  } catch {
    return false;
  }
}

export const mavenInstallSettings: ActionHandler = {
  check: async (_step, ctx) => {
    const source = readNormalized(sourceFile(ctx));
    return source !== null && source === readNormalized(targetFile(ctx));
  },
  run: async (_step, ctx) => {
    const source = sourceFile(ctx);
    const target = targetFile(ctx);
    if (!isRegularFile(source)) {
      return { ok: false, message: `O projeto não tem ${SOURCE_RELATIVE_PATH}. Copie para ~/.m2 o settings.xml indicado no README.` };
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (fs.existsSync(target)) {
      const backup = `${target}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      fs.copyFileSync(target, backup);
      ctx.output(`Backup do settings.xml atual: ${backup}`);
    }
    fs.copyFileSync(source, target);
    // O mirror redireciona todos os downloads do Maven: mostra para o dev ver para onde aponta.
    const urls = [...fs.readFileSync(target, 'utf-8').matchAll(MIRROR_URL_PATTERN)].map((match) => match[1]);
    ctx.output(`settings.xml instalado em ${target}. Repositório(s): ${urls.join(', ') || 'nenhum'}`);
    return { ok: true };
  },
};
