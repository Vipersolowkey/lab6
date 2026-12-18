import { mkdir, writeFile, readFile, open, rename, unlink, lstat, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import * as z from 'zod/v4';
import { Workspace, SafeError, digest, MAX_BYTES } from './workspace.js';
const proposalSchema = z.object({ id: z.uuid(), root: z.string(), path: z.string(), before: z.string(), after: z.string(), beforeHash: z.string(), afterHash: z.string(), createdAt: z.number(), expiresAt: z.number(), digest: z.string() }).strict();
export type Proposal = z.infer<typeof proposalSchema>;
const signedFields = (p: Omit<Proposal, 'digest'> | Proposal) => JSON.stringify([p.id,p.root,p.path,p.beforeHash,p.afterHash,p.createdAt,p.expiresAt]);
export class Proposals {
  private constructor(readonly workspace: Workspace, readonly directory: string) {}
  static async create(workspace: Workspace, stateBase = path.join(homedir(), '.guildspace-mcp')) {
    const base = path.resolve(stateBase);
    const relative = path.relative(workspace.root, base);
    if (!relative.startsWith('..') && !path.isAbsolute(relative)) throw new SafeError('Approval state must be outside the workspace.');
    await mkdir(base, { recursive: true, mode: 0o700 });
    const stat = await lstat(base);
    if (stat.isSymbolicLink() || await realpath(base) !== base) throw new SafeError('Approval state path must be canonical and not a link.');
    const directory = path.join(base, digest(workspace.root));
    await mkdir(directory, { mode: 0o700, recursive: true });
    if ((await lstat(directory)).isSymbolicLink()) throw new SafeError('Linked approval state is blocked.');
    return new Proposals(workspace, directory);
  }
  filename(id: string, suffix = 'json') {
    if (!z.uuid().safeParse(id).success) throw new SafeError('Invalid proposal ID.');
    return path.join(this.directory, `${id}.${suffix}`);
  }
  async create(relative: string, expectedSha256: string, after: string) {
    this.workspace.writable(relative);
    if (Buffer.byteLength(after) > MAX_BYTES || after.includes('\0')) throw new SafeError('Replacement must be UTF-8 text <=128 KiB.');
    const source = await this.workspace.read(relative);
    if (source.sha256 !== expectedSha256) throw new SafeError('Source changed; read it again before proposing.');
    if (after === source.text) throw new SafeError('Patch makes no change.');
    const proposal = { id: randomUUID(), root: this.workspace.root, path: relative, before: source.text, after,
      beforeHash: source.sha256, afterHash: digest(after), createdAt: Date.now(), expiresAt: Date.now() + 900000 };
    const record: Proposal = { ...proposal, digest: digest(signedFields(proposal)) };
    await writeFile(this.filename(record.id), JSON.stringify(record), { flag: 'wx', mode: 0o600 });
    return record;
  }
  async load(id: string) {
    const record = proposalSchema.parse(JSON.parse(await readFile(this.filename(id), 'utf8')));
    if (record.root !== this.workspace.root || record.id !== id || digest(record.before) !== record.beforeHash || digest(record.after) !== record.afterHash || digest(signedFields(record)) !== record.digest) throw new SafeError('Proposal integrity check failed.');
    if (Date.now() > record.expiresAt) throw new SafeError('Proposal expired; create and review a new one.');
    this.workspace.writable(record.path);
    return record;
  }
  // This method is deliberately NOT registered as an MCP tool.
  // The only production caller is approve.ts after an interactive terminal review.
  async approveReviewed(record: Proposal) {
    const current = await this.load(record.id);
    if (current.digest !== record.digest) throw new SafeError('Proposal changed while being reviewed.');
    const source = await this.workspace.read(record.path);
    if (source.sha256 !== record.beforeHash) throw new SafeError('Source changed since proposal.');
    await writeFile(this.filename(record.id, 'approved'), record.digest, { flag: 'wx', mode: 0o600 });
  }
  async apply(id: string) {
    const lock = await open(this.filename(id, 'lock'), 'wx', 0o600).catch(() => { throw new SafeError('Proposal is already being applied or was interrupted.'); });
    let temporary: string | undefined;
    try {
      const record = await this.load(id);
      const approved = await readFile(this.filename(id, 'approved'), 'utf8').catch(() => { throw new SafeError('Human approval required. Use the separate interactive approval CLI.'); });
      const a = Buffer.from(approved), b = Buffer.from(record.digest);
      if (a.length !== b.length || !timingSafeEqual(a,b)) throw new SafeError('Approval does not match exact proposal digest.');
      const source = await this.workspace.read(record.path);
      if (source.sha256 === record.afterHash) throw new SafeError('Proposal was already applied.');
      if (source.sha256 !== record.beforeHash) throw new SafeError('Source changed after review. Refusing to overwrite.');
      const target = await this.workspace.resolve(record.path);
      const mode = (await lstat(target)).mode;
      temporary = path.join(path.dirname(target), `.mcp-${randomUUID()}.tmp`);
      await writeFile(temporary, record.after, { flag: 'wx', mode });
      if ((await this.workspace.read(record.path)).sha256 !== record.beforeHash || await this.workspace.resolve(record.path) !== target) throw new SafeError('Source/path changed during apply.');
      // Consume authorization before mutation: crashes fail closed, never re-authorize silently.
      await rename(this.filename(id, 'approved'), this.filename(id, 'consumed'));
      await rename(temporary, target); temporary = undefined;
      return { proposalId: id, path: record.path, sha256: record.afterHash, applied: true };
    } finally {
      if (temporary) await unlink(temporary).catch(() => {});
      await lock.close(); await unlink(this.filename(id, 'lock')).catch(() => {});
    }
  }
}
