// Handlers IPC dos passos 5 (execução do plano e diagnóstico de passo que falhou) e 6 (rodar a aplicação), mais a pasta de logs.
// Os eventos do main vão para a janela que pediu a ação.
import { ipcMain, type WebContents } from 'electron';
import { IPC } from '../../shared/ipc';
import {
  cancelExecution, confirmManual, retryStep, setExecEventSink, skipStep, startExecution, submitEnv,
} from '../services/execution/runner';
import { applyGeneratedStepFix, generateStepFix, previewStepFix } from '../services/fix/stepFix';
import { openLogsFolder } from '../services/logs';
import { openAppUrl, setRunEventSink, startRun, startRunInTerminal, stopTerminalRun } from '../services/run';
import { invalidInput, isId, isIdList, isStringRecord } from './inputValidation';

function bindSinks(sender: WebContents): void {
  setExecEventSink((event) => !sender.isDestroyed() && sender.send(IPC.EXEC_EVENT, event));
  setRunEventSink((event) => !sender.isDestroyed() && sender.send(IPC.RUN_EVENT, event));
}

export function registerExecutionHandlers(): void {
  ipcMain.handle(IPC.EXEC_START, (event, planId: unknown) => {
    bindSinks(event.sender);
    return isId(planId) ? startExecution(planId) : invalidInput;
  });
  ipcMain.handle(IPC.EXEC_RETRY, (_e, stepId: unknown) => (isId(stepId) ? retryStep(stepId) : invalidInput));
  ipcMain.handle(IPC.EXEC_SKIP, (_e, stepId: unknown) => (isId(stepId) ? skipStep(stepId) : invalidInput));
  ipcMain.handle(IPC.EXEC_CONFIRM, (_e, stepId: unknown) => (isId(stepId) ? confirmManual(stepId) : invalidInput));
  ipcMain.handle(IPC.EXEC_SUBMIT_ENV, (_e, stepId: unknown, values: unknown) =>
    isId(stepId) && isStringRecord(values) ? submitEnv(stepId, values) : invalidInput);
  ipcMain.handle(IPC.EXEC_CANCEL, () => cancelExecution());
  ipcMain.handle(IPC.EXEC_FIX_PREVIEW, (_e, stepId: unknown) => (isId(stepId) ? previewStepFix(stepId) : invalidInput));
  ipcMain.handle(IPC.EXEC_FIX_GENERATE, (_e, stepId: unknown) => (isId(stepId) ? generateStepFix(stepId) : invalidInput));
  ipcMain.handle(IPC.EXEC_FIX_APPLY, (_e, planId: unknown, stepIds: unknown) =>
    isId(planId) && isIdList(stepIds) ? applyGeneratedStepFix(planId, stepIds) : invalidInput);

  ipcMain.handle(IPC.RUN_START, (event) => {
    bindSinks(event.sender);
    return startRun();
  });
  ipcMain.handle(IPC.RUN_START_TERMINAL, (event) => {
    bindSinks(event.sender);
    return startRunInTerminal();
  });
  ipcMain.handle(IPC.RUN_STOP_TERMINAL, () => stopTerminalRun());
  ipcMain.handle(IPC.RUN_OPEN_URL, (_e, url: unknown) => (typeof url === 'string' ? openAppUrl(url) : invalidInput));
  ipcMain.handle(IPC.LOGS_OPEN, () => openLogsFolder());
}
