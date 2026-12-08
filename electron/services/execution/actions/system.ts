// Ações de sistema com privilégio: pacote apt, serviço e grupo docker, via pkexec.
import os from 'node:os';
import { paramValue } from '../../../../shared/catalog';
import { runQuick } from '../process';
import { runWithPkexec, type ActionHandler } from './types';

const APT_TIMEOUT_MS = 15 * 60_000;
const SYSTEM_TIMEOUT_MS = 2 * 60_000;
const USERNAME_PATTERN = /^[a-z_][a-z0-9_-]*$/;

export const aptInstall: ActionHandler = {
  check: async (step) => {
    const { output } = await runQuick('dpkg-query', ['-W', '-f=${Status}', paramValue(step.params, 'package')]);
    return output.trim() === 'install ok installed';
  },
  run: (step, ctx) =>
    runWithPkexec(ctx, ['apt-get', 'install', '-y', paramValue(step.params, 'package')], APT_TIMEOUT_MS),
};

export const serviceStart: ActionHandler = {
  check: async (step) => (await runQuick('systemctl', ['is-active', paramValue(step.params, 'service')])).output.trim() === 'active',
  run: (step, ctx) => runWithPkexec(ctx, ['systemctl', 'start', paramValue(step.params, 'service')], SYSTEM_TIMEOUT_MS),
};

export const dockerAddUserToGroup: ActionHandler = {
  check: async () => {
    const { output } = await runQuick('getent', ['group', 'docker']);
    const members = output.trim().split(':').pop()?.split(',') ?? [];
    return members.includes(os.userInfo().username);
  },
  run: async (_step, ctx) => {
    const user = os.userInfo().username;
    if (!USERNAME_PATTERN.test(user)) {
      return { ok: false, message: 'Nome de usuário inesperado; adicione-se ao grupo docker manualmente.' };
    }
    const result = await runWithPkexec(ctx, ['usermod', '-aG', 'docker', user], SYSTEM_TIMEOUT_MS);
    return result.ok ? { ok: true, note: 'Faça logout e login para o grupo docker valer.' } : result;
  },
};
