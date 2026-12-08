// Estado dos passos 2 (IntelliJ) e 3 (varredura): resultado, carregamento e erro.
// Nada roda ao entrar no passo; só pelo botão (specs 07 e 02).
import { useState } from 'react';
import type { IdeCheckResult } from '../../shared/ide';
import type { ScanResult } from '../../shared/scan';
import { ideService, scanService } from '../services/setupServices';

export function useIdeCheck() {
  const [result, setResult] = useState<IdeCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openedHint, setOpenedHint] = useState(false);

  const check = async () => {
    setChecking(true);
    setError(null);
    const response = await ideService.check();
    setChecking(false);
    setOpenedHint(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult(response.data);
  };

  const openProject = async () => {
    setError(null);
    const response = await ideService.openProject();
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setOpenedHint(true);
  };

  return { result, checking, error, openedHint, check, openProject };
}

export function useScan() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setRunning(true);
    setError(null);
    const response = await scanService.run();
    setRunning(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult(response.data);
  };

  return { result, running, error, run };
}
