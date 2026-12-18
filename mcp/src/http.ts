import { createRuntime } from './server.js';
import { createHttpServer } from './httpServer.js';
import { publicError } from './workspace.js';
try {
  const { workspace, proposals } = await createRuntime();
  const port = Number(process.env.MCP_HTTP_PORT || 3102);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port');
  const token = process.env.MCP_HTTP_TOKEN || '';
  const origins = (process.env.MCP_ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map(value => value.trim());
  const server = createHttpServer(workspace, proposals, token, origins);
  server.listen(port, '127.0.0.1', () => console.error(`Guildspace MCP HTTP listening on 127.0.0.1:${port}/mcp`));
  server.on('error', () => { console.error('Could not start MCP HTTP listener.'); process.exitCode = 1; });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { server.close(); server.closeAllConnections(); });
} catch (error) { console.error(publicError(error)); process.exitCode = 1; }
