// Validação de argumentos vindos do renderer: entrada não confiável (clean-code.md, segurança).

const MAX_ID_LENGTH = 100;
const MAX_VALUE_LENGTH = 2_000;
const MAX_ENTRIES = 100;

export function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_ID_LENGTH && /^[\w-]+$/.test(value);
}

export function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= MAX_ENTRIES && value.every(isId);
}

export function isStringRecord(value: unknown): value is Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const entries = Object.entries(value);
  return entries.length <= MAX_ENTRIES &&
    entries.every(([key, v]) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) && typeof v === 'string' && v.length <= MAX_VALUE_LENGTH);
}

export const invalidInput = { ok: false as const, message: 'Dados inválidos enviados pela interface.' };
