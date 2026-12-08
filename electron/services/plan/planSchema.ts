// JSON Schema pedido ao provedor (saída estruturada). Compatível com o modo estrito da OpenAI:
// todo objeto lista seus campos e não aceita campos extras (por isso params é uma lista).
import { ACTION_TYPES } from '../../../shared/catalog';

const stepSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'params', 'title', 'reason'],
  properties: {
    action: { type: 'string', enum: [...ACTION_TYPES] },
    params: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'value'],
        properties: { name: { type: 'string' }, value: { type: 'string' } },
      },
    },
    title: { type: 'string' },
    reason: { type: 'string' },
  },
};

const planProperties = {
  steps: { type: 'array', items: stepSchema },
  alreadyOk: {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['item', 'reason'],
      properties: { item: { type: 'string' }, reason: { type: 'string' } },
    },
  },
  warnings: { type: 'array', items: { type: 'string' } },
};

export const PLAN_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['steps', 'alreadyOk', 'warnings'],
  properties: planProperties,
};

export const FIX_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['diagnosis', 'steps', 'alreadyOk', 'warnings'],
  properties: { diagnosis: { type: 'string' }, ...planProperties },
};
