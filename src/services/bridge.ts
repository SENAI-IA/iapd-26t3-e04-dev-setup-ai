// Chamada segura à ponte window.devSetup: exceção do IPC vira resultado de erro, nunca some.

export type BridgeFailure = { ok: false; error?: string; message: string };

const BRIDGE_ERROR = 'Não foi possível falar com o processo principal do app. Tente novamente.';

export async function callBridge<T>(call: () => Promise<T>): Promise<T | BridgeFailure> {
  try {
    return await call();
  } catch (error) {
    console.error('[bridge]', error);
    return { ok: false, error: 'bridge', message: BRIDGE_ERROR };
  }
}
