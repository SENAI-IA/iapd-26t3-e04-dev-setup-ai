// Checagem HTTP da aplicação e espera de porta livre. Só aceita localhost (spec 06, DD-4/DD-6).
import net from 'node:net';

const PROBE_TIMEOUT_MS = 10_000;
const PROBE_ATTEMPTS = 3;
const PROBE_INTERVAL_MS = 5_000;
const PORT_POLL_MS = 1_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isLocalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname);
  } catch {
    return false;
  }
}

// Status < 500 conta como no ar: telas de login respondem 302 ou 401.
export async function probeUrl(url: string, onAttempt: (attempt: number) => void, attempts = PROBE_ATTEMPTS): Promise<boolean> {
  if (!isLocalUrl(url)) {
    return false;
  }
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    onAttempt(attempt);
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
      if (response.status < 500) {
        return true;
      }
    } catch {
      // Conexão recusada: tenta de novo depois do intervalo.
    }
    if (attempt < attempts) {
      await sleep(PROBE_INTERVAL_MS);
    }
  }
  return false;
}

export function isPortInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port });
    socket.setTimeout(500);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
  });
}

export async function waitPortFree(port: number, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortInUse(port))) {
      return true;
    }
    await sleep(PORT_POLL_MS);
  }
  return false;
}
