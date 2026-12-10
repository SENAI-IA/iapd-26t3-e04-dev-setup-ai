// Testes do processo filho real (sem shell): linhas mascaradas, código de saída, tempo limite, cancelamento.
import { describe, expect, it } from 'vitest';
import { runQuick, startProcess } from '../../electron/services/execution/process';

describe('startProcess', () => {
  it('entrega cada linha de stdout e stderr já mascarada', async () => {
    const lines: string[] = [];
    const result = await startProcess({
      file: 'sh', args: ['-c', 'echo um; echo "password=xyz" 1>&2; printf "sem-quebra"'],
      timeoutMs: 5_000, onLine: (line) => lines.push(line),
    }).done;
    expect(result.exitCode).toBe(0);
    expect(lines).toEqual(expect.arrayContaining(['um', 'password=<mascarado>', 'sem-quebra']));
    expect(result.lastLines).toHaveLength(3);
  });

  it('repassa stdin e código de saída diferente de zero', async () => {
    const lines: string[] = [];
    const result = await startProcess({
      file: 'sh', args: ['-c', 'read x; echo "lido $x"; exit 3'], stdin: 'abc\n', timeoutMs: 5_000, onLine: (l) => lines.push(l),
    }).done;
    expect(result.exitCode).toBe(3);
    expect(lines).toEqual(['lido abc']);
  });

  it('runQuick junta código e saída', async () => {
    await expect(runQuick('sh', ['-c', 'echo a; echo b'])).resolves.toEqual({ code: 0, output: 'a\nb' });
  });

  it('marca tempo esgotado e cancelamento', async () => {
    const timed = await startProcess({ file: 'sleep', args: ['5'], timeoutMs: 50, onLine: () => undefined }).done;
    expect(timed.timedOut).toBe(true);
    const running = startProcess({ file: 'sleep', args: ['5'], timeoutMs: 5_000, onLine: () => undefined });
    running.cancel();
    expect((await running.done).cancelled).toBe(true);
  });

  it('informa erro ao iniciar comando inexistente', async () => {
    const result = await startProcess({ file: 'comando-que-nao-existe-xyz', args: [], timeoutMs: 1_000, onLine: () => undefined }).done;
    expect(result.spawnError).toMatch(/ENOENT/);
  });
});
