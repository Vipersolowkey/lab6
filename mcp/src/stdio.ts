import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { buildServer, createRuntime } from './server.js';
import { publicError } from './workspace.js';
try {
  const { workspace, proposals } = await createRuntime();
  const handle = serveStdio(() => buildServer(workspace, proposals));
  console.error('Guildspace MCP ready on stdio.');
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { void handle.close(); });
} catch (error) { console.error(publicError(error)); process.exitCode = 1; }
