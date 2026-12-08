// Passo 3: roda a varredura da máquina e guarda o último resultado válido.
import type { ScanResponse, ScanResult } from '../../shared/scan';
import { runPythonScript } from './python';
import { isScanResult } from './validation';

const SCAN_TIMEOUT_MS = 60_000;

let lastScan: ScanResult | null = null;

export async function runScan(): Promise<ScanResponse> {
  const result = await runPythonScript('scan.py', [], { timeoutMs: SCAN_TIMEOUT_MS, label: 'A varredura' });
  if (!result.ok) {
    return result;
  }
  if (!isScanResult(result.data)) {
    console.error('[scan] resultado fora do contrato:', result.data);
    return { ok: false, error: 'invalid-output', message: 'A varredura retornou dados inesperados.' };
  }
  lastScan = result.data;
  return { ok: true, data: lastScan };
}

export function getLastScan(): ScanResult | null {
  return lastScan;
}
