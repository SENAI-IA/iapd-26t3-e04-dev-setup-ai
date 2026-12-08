// Handlers IPC do passo 4 (configurações de IA e plano) e da correção do passo 7.
import { ipcMain } from 'electron';
import { IPC } from '../../shared/ipc';
import { getPublicSettings, isValidSettingsInput, saveSettings } from '../services/aiSettings';
import { generateFix, getFixStatus, previewFixPayload } from '../services/fix';
import { approvePlan, generatePlan, previewPlanPayload } from '../services/plan';
import { invalidInput, isId, isIdList } from './inputValidation';

export function registerPlanHandlers(): void {
  ipcMain.handle(IPC.AI_SETTINGS_GET, () => getPublicSettings());
  ipcMain.handle(IPC.AI_SETTINGS_SAVE, (_event, input: unknown) => {
    if (!isValidSettingsInput(input)) {
      throw new Error('Configurações de IA inválidas.');
    }
    return saveSettings(input);
  });
  ipcMain.handle(IPC.PLAN_PREVIEW, () => previewPlanPayload());
  ipcMain.handle(IPC.PLAN_GENERATE, () => generatePlan());
  ipcMain.handle(IPC.PLAN_APPROVE, (_event, planId: unknown, stepIds: unknown) =>
    isId(planId) && isIdList(stepIds) ? approvePlan(planId, stepIds) : invalidInput);
  ipcMain.handle(IPC.FIX_STATUS, () => getFixStatus());
  ipcMain.handle(IPC.FIX_PREVIEW, () => previewFixPayload());
  ipcMain.handle(IPC.FIX_GENERATE, () => generateFix());
}
