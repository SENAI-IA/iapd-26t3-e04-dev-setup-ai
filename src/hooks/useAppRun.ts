// Estado do passo 6: log em tempo real, fase atual e resultado ("subiu" ou falha).
import { useEffect, useState } from 'react';
import type { RunEvent, RunOutcome } from '../../shared/run';
import { runService } from '../services/setupServices';

const MAX_OUTPUT_LINES = 500;

export type RunPhase =
  | { kind: 'idle' }
  | { kind: 'waiting-ide-confirm' }
  | { kind: 'waiting-port-free'; port: number }
  | { kind: 'running' }
  | { kind: 'probing'; url: string; attempt: number }
  | { kind: 'done' };

export function useAppRun() {
  const [phase, setPhase] = useState<RunPhase>({ kind: 'idle' });
  const [output, setOutput] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [runs, setRuns] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Assina os eventos do run no main (mundo externo); cancela ao desmontar.
  useEffect(() => runService.onEvent((event: RunEvent) => {
    if (event.type === 'output') {
      setPhase((current) => (current.kind === 'waiting-ide-confirm' ? { kind: 'running' } : current));
      setOutput((lines) => [...lines, event.line].slice(-MAX_OUTPUT_LINES));
    } else if (event.type === 'outcome') {
      setOutcome(event.outcome);
      setPhase({ kind: 'done' });
    } else if (event.type === 'probing') {
      setPhase({ kind: 'probing', url: event.url, attempt: event.attempt });
    } else {
      setPhase(event.type === 'waiting-port-free' ? { kind: 'waiting-port-free', port: event.port } : { kind: 'waiting-ide-confirm' });
    }
  }), []);

  const begin = async (call: () => ReturnType<typeof runService.start>) => {
    setOutcome(null);
    setOutput([]);
    setError(null);
    setPhase({ kind: 'running' });
    setRuns((n) => n + 1);
    const response = await call();
    if (!response.ok) {
      setError(response.message);
      setPhase({ kind: 'idle' });
    }
  };

  return {
    phase, output, outcome, runs, error,
    start: () => void begin(runService.start),
    startTerminal: () => void begin(runService.startTerminal),
    stopTerminal: () => void runService.stopTerminal(),
    openUrl: (url: string) => void runService.openUrl(url),
  };
}
