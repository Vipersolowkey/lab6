import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink, link } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { Workspace, digest } from '../workspace.js';
import { Proposals } from '../proposals.js';
import { createHttpServer } from '../httpServer.js';
const stdio = fileURLToPath(new URL('../stdio.js', import.meta.url));
const approve = fileURLToPath(new URL('../approve.js', import.meta.url));
async function fixture() {
  const directory = await mkdtemp(path.join(tmpdir(), 'guildspace-mcp-test-'));
  const root = path.join(directory, 'repo'), state = path.join(directory, 'state');
  await mkdir(path.join(root, 'client/src'), { recursive: true });
  await writeFile(path.join(root,'package.json'), JSON.stringify({ name: 'fixture', scripts: { test: 'node --test' } }));
  await writeFile(path.join(root,'client/src/Example.jsx'), 'export default function Example() { return <button>Save</button>; }\n');
  const workspace = await Workspace.create(root), proposals = await Proposals.create(workspace,state);
  return { root, state, directory, workspace, proposals, cleanup: () => rm(directory,{ recursive: true, force: true }) };
}
async function connectStdio(root: string, state: string, modern = true) {
  const client = new Client({ name: 'test-host', version: '1' }, modern ? { versionNegotiation: { mode: { pin: '2026-07-28' } } } : {});
  const transport = new StdioClientTransport({ command: process.execPath, args: [stdio], env: { ...getDefaultEnvironment(), MCP_WORKSPACE_ROOT: root, MCP_STATE_HOME: state }, stderr: 'pipe' });
  let stderr = ''; transport.stderr?.on('data', data => { stderr += String(data); });
  await client.connect(transport);
  return { client, diagnostics: () => stderr };
}
function data(result: Awaited<ReturnType<Client['callTool']>>) {
  assert.ok(!result.isError, JSON.stringify(result));
  return result.structuredContent as Record<string, unknown>;
}
test('real stdio 2026 discovery, five explicit input/output schemas, calls and recoverable errors', async () => {
  const f = await fixture(); let client: Client | undefined;
  try {
    const connection = await connectStdio(f.root,f.state); client = connection.client;
    assert.equal(client.getNegotiatedProtocolVersion(),'2026-07-28');
    const discovery = await client.discover(); assert.ok(discovery);
    const tools = await client.listTools();
    assert.deepEqual(tools.tools.map(t => t.name).sort(), ['apply_patch','project_info','propose_patch','read_source','search_source']);
    assert.ok(tools.tools.every(t => t.description && t.inputSchema && t.outputSchema));
    assert.ok(!tools.tools.some(t => /approve|shell|exec/.test(t.name)));
    const info = data(await client.callTool({ name: 'project_info', arguments: {} }));
    assert.ok(JSON.stringify(info).includes('node --test'));
    const source = data(await client.callTool({ name: 'read_source', arguments: { path: 'client/src/Example.jsx' } }));
    assert.equal(source.sha256,digest(source.text as string));
    const found = data(await client.callTool({ name: 'search_source', arguments: { query: 'Save', limit: 1 } }));
    assert.equal((found.matches as unknown[]).length,1);
    for (const args of [{ path: '../outside.txt' }, { path: 'C:/Windows/win.ini' }, { path: 'client/src/missing.jsx' }, { path: 'client/src/Example.jsx', shell: 'whoami' }, { path: 'client\\src\\Example.jsx' }, { path: 'client/src/Example.jsx:stream' }]) {
      assert.equal((await client.callTool({ name: 'read_source', arguments: args })).isError,true);
    }
    assert.equal((await client.callTool({ name: 'search_source', arguments: { query: '', limit: 999 } })).isError,true);
    assert.ok(data(await client.callTool({ name: 'project_info', arguments: {} })));
    assert.match(connection.diagnostics(), /ready on stdio/);
  } finally { await client?.close(); await f.cleanup(); }
});
test('legacy stdio handshake still interoperates with the same factory', async () => {
  const f = await fixture(); let client: Client | undefined;
  try { ({ client } = await connectStdio(f.root,f.state,false)); assert.match(client.getNegotiatedProtocolVersion() || '', /^2025-/); assert.equal((await client.listTools()).tools.length,5); }
  finally { await client?.close(); await f.cleanup(); }
});
test('secret, oversized, binary, hardlink and junction protection on real filesystem', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.root,'.env'),'TOKEN=secret');
    await writeFile(path.join(f.root,'credentials.json'),'secret');
    await writeFile(path.join(f.root,'renamed.txt'),'-----BEGIN PRIVATE KEY-----');
    await writeFile(path.join(f.root,'binary.txt'),Buffer.from([0,1,2]));
    await writeFile(path.join(f.root,'large.txt'),'x'.repeat(131073));
    for (const name of ['.env','credentials.json','renamed.txt','binary.txt','large.txt']) await assert.rejects(f.workspace.read(name));
    await mkdir(path.join(f.directory,'outside')); await writeFile(path.join(f.directory,'outside','private.txt'),'outside');
    await symlink(path.join(f.directory,'outside'),path.join(f.root,'client/src/escape'), process.platform === 'win32' ? 'junction' : 'dir');
    await assert.rejects(f.workspace.read('client/src/escape/private.txt'));
    await link(path.join(f.directory,'outside/private.txt'),path.join(f.root,'client/src/hard.txt'));
    await assert.rejects(f.workspace.read('client/src/hard.txt'));
    await assert.rejects(Proposals.create(f.workspace,path.join(f.root,'approvals')));
    const listing = await f.workspace.files(); assert.ok(!listing.files.some(p => p.includes('private.txt') || p.includes('credentials')));
  } finally { await f.cleanup(); }
});
test('MCP cannot self-approve; trusted host simulation approves exact digest; write is atomic, one-use and conflict-safe', async () => {
  const f = await fixture(); let client: Client | undefined;
  try {
    ({ client } = await connectStdio(f.root,f.state));
    const file = 'client/src/Example.jsx';
    const before = data(await client.callTool({ name: 'read_source', arguments: { path: file } }));
    const replacement = (before.text as string).replace('<button>','<button type="button">');
    const proposal = data(await client.callTool({ name: 'propose_patch', arguments: { path: file, expectedSha256: before.sha256, replacement } }));
    const id = proposal.proposalId as string;
    assert.equal(await readFile(path.join(f.root,file),'utf8'), before.text);
    assert.equal((await client.callTool({ name: 'apply_patch', arguments: { proposalId: id } })).isError,true);
    assert.equal((await client.callTool({ name: 'apply_patch', arguments: { proposalId: id, approved: true } })).isError,true);
    assert.equal((await client.callTool({ name: 'read_source', arguments: { path: `../state/${id}.approved` } })).isError,true);
    // A test-only host action writes the same external state that the human CLI writes.
    // This is NOT evidence that an actual human approved this test patch.
    await f.proposals.approveReviewed(await f.proposals.load(id));
    const concurrent = await Promise.all([client.callTool({ name: 'apply_patch', arguments: { proposalId: id } }),client.callTool({ name: 'apply_patch', arguments: { proposalId: id } })]);
    assert.equal(concurrent.filter(r => !r.isError).length,1);
    assert.equal(await readFile(path.join(f.root,file),'utf8'),replacement);
    assert.equal((await client.callTool({ name: 'apply_patch', arguments: { proposalId: id } })).isError,true);
    const current = await f.workspace.read(file);
    const stale = await f.proposals.create(file,current.sha256,replacement + '// review\n');
    await f.proposals.approveReviewed(stale);
    await writeFile(path.join(f.root,file),replacement + '// concurrent edit\n');
    await assert.rejects(f.proposals.apply(stale.id), /Source changed/);
    assert.match(await readFile(path.join(f.root,file),'utf8'),/concurrent edit/);
    assert.equal((await client.callTool({ name: 'propose_patch', arguments: { path: 'package.json', expectedSha256: '0'.repeat(64), replacement: '{}' } })).isError,true);
  } finally { await client?.close(); await f.cleanup(); }
});
test('tampered and expired proposals fail closed; CLI refuses noninteractive approval', async () => {
  const f = await fixture();
  try {
    const source = await f.workspace.read('client/src/Example.jsx');
    const record = await f.proposals.create(source.path,source.sha256,source.text+'// proposed\n');
    const filename = f.proposals.filename(record.id);
    await writeFile(filename,JSON.stringify({ ...record, after: 'tampered' }));
    await assert.rejects(f.proposals.load(record.id),/integrity/);
    const child = spawn(process.execPath,[approve,record.id],{ env: { ...process.env, MCP_WORKSPACE_ROOT: f.root, MCP_STATE_HOME: f.state }, stdio: ['pipe','pipe','pipe'] });
    let stderr = ''; child.stderr.on('data',chunk => { stderr += String(chunk); }); child.stdin.end('APPROVE anything\n');
    const [code] = await once(child,'exit'); assert.equal(code,1); assert.match(stderr,/interactive terminal/);
    const expired = { ...record, expiresAt: Date.now() - 1 };
    expired.digest = digest(JSON.stringify([expired.id,expired.root,expired.path,expired.beforeHash,expired.afterHash,expired.createdAt,expired.expiresAt]));
    await writeFile(filename,JSON.stringify(expired));
    await assert.rejects(f.proposals.load(record.id),/expired/);
  } finally { await f.cleanup(); }
});
test('real loopback HTTP: 2026 negotiation, legacy stateless, exact Origin/Host, token, body limit and unsupported methods', async () => {
  const f = await fixture(); const token = 'test-token-'.repeat(5);
  const server = createHttpServer(f.workspace,f.proposals,token,['http://localhost:5173']);
  let client: Client | undefined; let legacy: Client | undefined;
  try {
    server.listen(0,'127.0.0.1'); await once(server,'listening');
    const address = server.address(); assert.ok(address && typeof address === 'object'); assert.equal(address.address,'127.0.0.1');
    const url = new URL(`http://127.0.0.1:${address.port}/mcp`);
    assert.equal((await fetch(url,{ method:'POST',headers: { Origin:'https://evil.invalid' } })).status,403);
    assert.equal((await fetch(url,{ method:'POST',headers: { Origin:'http://localhost:5174' } })).status,403);
    const badHost = await new Promise<number | undefined>((resolve,reject) => {
      const request = httpRequest(url,{ method:'POST',headers:{ Host:'evil.invalid', Authorization:`Bearer ${token}` } },response => { response.resume(); resolve(response.statusCode); });
      request.on('error',reject); request.end();
    });
    assert.equal(badHost,403);
    assert.equal((await fetch(url,{ method:'POST' })).status,401);
    client = new Client({ name:'http-test',version:'1' },{ versionNegotiation: { mode:{ pin:'2026-07-28' } } });
    await client.connect(new StreamableHTTPClientTransport(url,{ requestInit:{ headers:{ Authorization:`Bearer ${token}`, Origin:'http://localhost:5173' } } }));
    assert.equal(client.getNegotiatedProtocolVersion(),'2026-07-28'); assert.ok(await client.discover());
    assert.equal((await client.listTools()).tools.length,5);
    assert.ok(data(await client.callTool({ name:'read_source',arguments:{ path:'client/src/Example.jsx' } })));
    legacy = new Client({ name:'legacy-test',version:'1' });
    await legacy.connect(new StreamableHTTPClientTransport(url,{ requestInit:{ headers:{ Authorization:`Bearer ${token}` } } }));
    assert.equal((await legacy.listTools()).tools.length,5);
    const headers = { Authorization:`Bearer ${token}`, 'Content-Type':'application/json', Accept:'application/json, text/event-stream' };
    const tooLarge = await fetch(url,{ method:'POST',headers,body:JSON.stringify({ text:'x'.repeat(270000) }) }); assert.equal(tooLarge.status,413);
    const wrongMethod = await fetch(url,{ method:'PUT',headers }); assert.equal(wrongMethod.status,405);
  } finally { await client?.close(); await legacy?.close(); await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await f.cleanup(); }
});

test('stdio stdout contains only JSON-RPC frames; diagnostics go to stderr', { timeout: 10000 }, async () => {
  const f = await fixture();
  const child = spawn(process.execPath,[stdio], { env:{ ...getDefaultEnvironment(), MCP_WORKSPACE_ROOT:f.root, MCP_STATE_HOME:f.state }, stdio:['pipe','pipe','pipe'] });
  let stdout = '', stderr = '';
  child.stderr.on('data', chunk => { stderr += String(chunk); });
  try {
    await new Promise<void>((resolve,reject) => {
      let pending = '';
      const timer = setTimeout(() => reject(new Error('stdio response timeout')),5000);
      child.once('error',reject);
      child.stdout.on('data', chunk => {
        stdout += String(chunk); pending += String(chunk);
        let end;
        while ((end = pending.indexOf('\n')) >= 0) {
          const line = pending.slice(0,end).trim(); pending = pending.slice(end+1);
          try {
            const frame = JSON.parse(line) as { jsonrpc:string; id?:number };
            assert.equal(frame.jsonrpc,'2.0');
            if (frame.id === 1) {
              child.stdin.write(JSON.stringify({ jsonrpc:'2.0',method:'notifications/initialized' })+'\n');
              child.stdin.write(JSON.stringify({ jsonrpc:'2.0',id:2,method:'tools/list' })+'\n');
            }
            if (frame.id === 2) { clearTimeout(timer); resolve(); }
          } catch (error) { clearTimeout(timer); reject(error); }
        }
      });
      child.stdin.write(JSON.stringify({ jsonrpc:'2.0',id:1,method:'initialize',params:{ protocolVersion:'2025-11-25',capabilities:{},clientInfo:{ name:'wire-test',version:'1' } } })+'\n');
    });
    child.stdin.end(); await once(child,'exit');
    assert.ok(stdout.trim().split('\n').every(line => JSON.parse(line).jsonrpc === '2.0'));
    assert.match(stderr,/ready on stdio/);
  } finally { if (child.exitCode === null) { child.kill(); await once(child,'exit').catch(() => {}); } await f.cleanup(); }
});
