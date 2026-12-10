// Cliente MCP do IntelliJ. Único arquivo que conhece a biblioteca @modelcontextprotocol/sdk;
// o resto do app chama só callMcpTool (spec 05, DD-7).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { getLastIdeCheck } from '../ide';

const CLIENT_INFO = { name: 'devsetup-ai', version: '0.1.0' };
const DEFAULT_TOOL_TIMEOUT_MS = 60_000;

let connected: { url: string; client: Client } | null = null;

export type McpCallResult =
  | { ok: true; text: string }
  | { ok: false; message: string };

async function connect(url: string): Promise<Client> {
  if (connected?.url === url) {
    return connected.client;
  }
  await disconnect();
  const client = new Client(CLIENT_INFO);
  const transport = url.endsWith('/sse')
    ? new SSEClientTransport(new URL(url))
    : new StreamableHTTPClientTransport(new URL(url));
  await client.connect(transport);
  connected = { url, client };
  return client;
}

async function disconnect(): Promise<void> {
  const current = connected;
  connected = null;
  await current?.client.close().catch(() => undefined);
}

function textOf(content: unknown): string {
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((part: unknown) => (typeof part === 'object' && part !== null && 'text' in part ? String(part.text) : ''))
    .join('\n');
}

export async function callMcpTool(
  name: string,
  args: Record<string, unknown>,
  timeoutMs = DEFAULT_TOOL_TIMEOUT_MS,
): Promise<McpCallResult> {
  const url = getLastIdeCheck()?.mcpUrl;
  if (!url) {
    return { ok: false, message: 'MCP do IntelliJ não encontrado. Volte ao passo 2 e verifique de novo.' };
  }
  try {
    const client = await connect(url);
    const result = await client.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs });
    const text = textOf(result.content);
    return result.isError ? { ok: false, message: text || `A tool ${name} falhou.` } : { ok: true, text };
  } catch (error) {
    console.error(`[mcp] ${name} falhou:`, error);
    await disconnect();
    return { ok: false, message: 'O MCP do IntelliJ não respondeu. Reabra o IntelliJ e tente de novo.' };
  }
}
