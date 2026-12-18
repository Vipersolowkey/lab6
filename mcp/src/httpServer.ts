import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { buildServer } from './server.js';
import type { Workspace } from './workspace.js';
import type { Proposals } from './proposals.js';
export function createHttpServer(workspace: Workspace, proposals: Proposals, token: string, origins: string[]) {
  if (token.length < 32) throw new Error('MCP_HTTP_TOKEN must contain at least 32 characters.');
  if (!origins.length || origins.some(origin => { try { const url = new URL(origin); return !['http:', 'https:'].includes(url.protocol) || url.origin !== origin; } catch { return true; } })) throw new Error('Configure exact HTTP(S) origins without paths or wildcards.');
  const handler = createMcpHandler(() => buildServer(workspace, proposals), { maxRequestBodySize: 256 * 1024 });
  const nodeHandler = toNodeHandler(handler, { maxRequestBodySize: 256 * 1024, onerror: () => console.error('MCP HTTP adapter failed.') });
  const server = createServer((req, res) => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const reject = (status: number, message: string) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ error: message })); };
    if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(req.headers.host || '')) return reject(403, 'Host forbidden');
    const origin = req.headers.origin;
    if (origin !== undefined && !origins.includes(origin)) return reject(403, 'Origin forbidden');
    const actual = Buffer.from(req.headers.authorization || ''), expected = Buffer.from(`Bearer ${token}`);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return reject(401, 'Bearer authentication required');
    if (req.url !== '/mcp') return reject(404, 'Endpoint not found');
    res.setHeader('Cache-Control', 'no-store');
    // SDK owns protocol dispatch, legacy stateless compatibility and method semantics.
    void nodeHandler({ method: req.method || 'GET', url: req.url || '/', headers: req.headers, [Symbol.asyncIterator]: () => req[Symbol.asyncIterator]() }, res).catch(() => {
      console.error('MCP HTTP request failed.');
      if (!res.headersSent) reject(500, 'MCP request failed'); else res.end();
    });
  });
  server.on('close', () => { void handler.close(); });
  server.requestTimeout = 30000; server.headersTimeout = 10000;
  return server;
}
