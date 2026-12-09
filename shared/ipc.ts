// Nomes dos canais IPC. Fonte única: main, preload e renderer importam daqui.
export const IPC = {
  PROJECT_SELECT: 'project:select',

  IDE_CHECK: 'ide:check',
  IDE_OPEN_PROJECT: 'ide:open-project',

  SCAN_RUN: 'scan:run',

  AI_SETTINGS_GET: 'ai:settings-get',
  AI_SETTINGS_SAVE: 'ai:settings-save',

  PLAN_PREVIEW: 'plan:preview',
  PLAN_GENERATE: 'plan:generate',
  PLAN_APPROVE: 'plan:approve',

  EXEC_START: 'exec:start',
  EXEC_RETRY: 'exec:retry',
  EXEC_SKIP: 'exec:skip',
  EXEC_CONFIRM: 'exec:confirm',
  EXEC_SUBMIT_ENV: 'exec:submit-env',
  EXEC_CANCEL: 'exec:cancel',
  EXEC_EVENT: 'exec:event',
  EXEC_FIX_PREVIEW: 'exec:fix-preview',
  EXEC_FIX_GENERATE: 'exec:fix-generate',
  EXEC_FIX_APPLY: 'exec:fix-apply',

  RUN_START: 'run:start',
  RUN_START_TERMINAL: 'run:start-terminal',
  RUN_STOP_TERMINAL: 'run:stop-terminal',
  RUN_EVENT: 'run:event',
  RUN_OPEN_URL: 'run:open-url',

  FIX_PREVIEW: 'fix:preview',
  FIX_GENERATE: 'fix:generate',
  FIX_STATUS: 'fix:status',

  LOGS_OPEN: 'logs:open',
} as const;
