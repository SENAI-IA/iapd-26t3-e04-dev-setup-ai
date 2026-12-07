// Tipagem global de window.devSetup (exposto pelo preload).
import type { DevSetupApi } from '../../shared/types';

declare global {
  interface Window {
    devSetup: DevSetupApi;
  }
}

export {};
