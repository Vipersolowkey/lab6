import { createInterface } from 'node:readline/promises';
import { createRuntime } from './server.js';
import { publicError, SafeError } from './workspace.js';
try {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new SafeError('Approval requires a human interactive terminal; piped input is refused.');
  const id = process.argv[2];
  if (!id) throw new SafeError('Usage: node mcp/dist/approve.js <proposal-id>');
  const { proposals } = await createRuntime();
  const record = await proposals.load(id);
  // Escape terminal control sequences from untrusted source before displaying it.
  const display = (text: string) => [...text].map(ch => {
    const code = ch.charCodeAt(0);
    const control = code <= 8 || code >= 11 && code <= 31 || code >= 127 && code <= 159
      || code >= 0x202a && code <= 0x202e || code >= 0x2066 && code <= 0x2069;
    return control ? `\\u${code.toString(16).padStart(4, '0')}` : ch;
  }).join('');
  console.log(`Workspace: ${record.root}\nFile: ${record.path}\nExpires: ${new Date(record.expiresAt).toISOString()}\n--- BEFORE ---\n${display(record.before)}\n--- AFTER ---\n${display(record.after)}\n--- END ---\nDigest: ${record.digest}`);
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await terminal.question(`Review the complete replacement above. To approve, type APPROVE ${record.digest}\n> `);
    if (answer !== `APPROVE ${record.digest}`) throw new SafeError('Approval cancelled. No source file changed.');
    await proposals.approveReviewed(record);
    console.log('Approved exact proposal. The MCP apply_patch tool may now apply it once.');
  } finally { terminal.close(); }
} catch (error) { console.error(publicError(error)); process.exitCode = 1; }
