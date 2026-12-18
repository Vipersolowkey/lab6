import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
if (!process.env.MCP_WORKSPACE_ROOT) throw new Error('Set MCP_WORKSPACE_ROOT first.');
const client = new Client({ name: 'guildspace-demo-host', version: '1.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
const environment = { ...getDefaultEnvironment(), MCP_WORKSPACE_ROOT: process.env.MCP_WORKSPACE_ROOT,
  ...(process.env.MCP_STATE_HOME ? { MCP_STATE_HOME: process.env.MCP_STATE_HOME } : {}) };
try {
  await client.connect(new StdioClientTransport({ command: process.execPath,
    args: [fileURLToPath(new URL('./stdio.js', import.meta.url))], env: environment, stderr: 'inherit' }));
  console.log(`Negotiated: ${client.getNegotiatedProtocolVersion()}`);
  console.log('Tools:', (await client.listTools()).tools.map(tool => tool.name).join(', '));
  const info = await client.callTool({ name: 'project_info', arguments: {} });
  if (info.isError) throw new Error(JSON.stringify(info.content));
  const path = 'client/src/features/media/MediaPosts.jsx';
  const read = await client.callTool({ name: 'read_source', arguments: { path } });
  if (read.isError) throw new Error(JSON.stringify(read.content));
  const source = read.structuredContent as { text: string; sha256: string };
  const before = '<form onSubmit={submit}>';
  if (!source.text.includes(before)) throw new Error('Demo improvement already present or component changed; no patch created.');
  console.log('Finding: upload form does not expose its busy state via aria-busy.');
  const proposed = await client.callTool({ name: 'propose_patch', arguments: {
    path, expectedSha256: source.sha256, replacement: source.text.replace(before, '<form onSubmit={submit} aria-busy={busy}>'),
  } });
  if (proposed.isError) throw new Error(JSON.stringify(proposed.content));
  const proposal = proposed.structuredContent as { proposalId: string; digest: string; expiresAt: string };
  console.log('Proposal:', JSON.stringify({ proposalId: proposal.proposalId, digest: proposal.digest, expiresAt: proposal.expiresAt }, null, 2));
  const denied = await client.callTool({ name: 'apply_patch', arguments: { proposalId: proposal.proposalId } });
  if (!denied.isError) throw new Error('Security regression: unapproved patch was applied.');
  console.log('Verified: apply_patch rejected before human approval.');
  if (process.argv.includes('--preview')) {
    console.log('PREVIEW ONLY: source unchanged; no approval granted.');
  } else {
    if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Run the interactive demo in your own terminal, or pass --preview.');
    const approval = spawn(process.execPath, [fileURLToPath(new URL('./approve.js',import.meta.url)),proposal.proposalId], { env: { ...process.env, ...environment }, stdio:'inherit' });
    const [code] = await once(approval, 'exit');
    if (code !== 0) throw new Error('Human approval cancelled or failed; no apply requested.');
    const applied = await client.callTool({ name:'apply_patch',arguments:{ proposalId:proposal.proposalId } });
    if (applied.isError) throw new Error(JSON.stringify(applied.content));
    const verified = await client.callTool({ name:'read_source',arguments:{ path } });
    if (verified.isError || !(verified.structuredContent as { text:string }).text.includes('aria-busy={busy}')) throw new Error('Post-apply verification failed.');
    console.log('Applied and verified:', JSON.stringify(applied.structuredContent));
    console.log('Next: npm run lint && npm run build');
  }
} finally { await client.close(); }
