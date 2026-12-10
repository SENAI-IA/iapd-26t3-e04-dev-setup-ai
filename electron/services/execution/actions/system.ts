// Ações de sistema com privilégio: índice e pacote apt, serviço e grupo docker, via pkexec.
import os from 'node:os';
import { paramValue } from '../../../../shared/catalog';
import { runQuick } from '../process';
import { runWithPkexec, type ActionHandler } from './types';

const APT_TIMEOUT_MS = 15 * 60_000;
const SYSTEM_TIMEOUT_MS = 2 * 60_000;
const USERNAME_PATTERN = /^[a-z_][a-z0-9_-]*$/;

const isServiceActive = async (service: string) =>
  (await runQuick('systemctl', ['is-active', service])).output.trim() === 'active';

// Sem check: um índice "em dia" não tem verificação barata, e o update é seguro de repetir.
export const aptUpdate: ActionHandler = {
  run: (_step, ctx) => runWithPkexec(ctx, ['apt-get', 'update'], APT_TIMEOUT_MS),
};

export const aptInstall: ActionHandler = {
  check: async (step) => {
    const { output } = await runQuick('dpkg-query', ['-W', '-f=${Status}', paramValue(step.params, 'package')]);
    return output.trim() === 'install ok installed';
  },
  run: (step, ctx) =>
    runWithPkexec(ctx, ['apt-get', 'install', '-y', paramValue(step.params, 'package')], APT_TIMEOUT_MS),
};

export const serviceStart: ActionHandler = {
  check: (step) => isServiceActive(paramValue(step.params, 'service')),
  run: (step, ctx) => runWithPkexec(ctx, ['systemctl', 'start', paramValue(step.params, 'service')], SYSTEM_TIMEOUT_MS),
};

// Só para o serviço nesta sessão (stop, não disable): reiniciar a máquina o traz de volta.
export const serviceStop: ActionHandler = {
  check: async (step) => !(await isServiceActive(paramValue(step.params, 'service'))),
  run: (step, ctx) => runWithPkexec(ctx, ['systemctl', 'stop', paramValue(step.params, 'service')], SYSTEM_TIMEOUT_MS),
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
