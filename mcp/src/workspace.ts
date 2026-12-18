import { lstat, realpath, open, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
export const MAX_BYTES = 128 * 1024;
const extensions = new Set(['.js','.jsx','.ts','.tsx','.css','.html','.json','.md','.yml','.yaml','.txt']);
const excluded = new Set(['node_modules','dist','coverage','build','outputs']);
export class SafeError extends Error {}
export const digest = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export class Workspace {
  private constructor(readonly root: string) {}
  static async create(root: string) { return new Workspace(await realpath(root)); }
  validate(relative: string) {
    if (!relative || relative.length > 240 || relative.includes('\\') || /[:%]/.test(relative) || [...relative].some(ch => ch.charCodeAt(0) < 32) || path.isAbsolute(relative)) throw new SafeError('Use a plain workspace-relative path with forward slashes.');
    const parts = relative.split('/');
    if (parts.some(p => !p || p.startsWith('.') || p.endsWith('.') || p.endsWith(' ') || excluded.has(p.toLowerCase()) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(p))) throw new SafeError('Hidden, generated or unsafe paths are blocked.');
    if (parts.some(p => /secret|credential|service[-_]?account|(?:^|[-_.])token(?:[-_.]|$)|(?:^|[-_.])private[-_]?key/i.test(p))) throw new SafeError('Secret/configuration credential files are blocked.');
    if (!extensions.has(path.extname(relative).toLowerCase())) throw new SafeError('File type is not allowlisted.');
    return path.join(this.root, ...parts);
  }
  async resolve(relative: string) {
    const target = this.validate(relative);
    let cursor = this.root;
    for (const part of relative.split('/')) {
      cursor = path.join(cursor, part);
      const stat = await lstat(cursor);
      if (stat.isSymbolicLink()) throw new SafeError('Symlinks and junctions are blocked.');
    }
    const resolved = await realpath(target);
    const rel = path.relative(this.root, resolved);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new SafeError('Path escapes workspace.');
    return resolved;
  }
  async read(relative: string) {
    const target = await this.resolve(relative);
    const file = await open(target, 'r');
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.nlink !== 1) throw new SafeError('Only regular files with one hard link are supported.');
      if (stat.size > MAX_BYTES) throw new SafeError('File exceeds 128 KiB.');
      const buffer = Buffer.alloc(MAX_BYTES + 1);
      let bytesRead = 0;
      while (bytesRead < buffer.length) {
        const next = await file.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead);
        if (!next.bytesRead) break;
        bytesRead += next.bytesRead;
      }
      if (bytesRead > MAX_BYTES) throw new SafeError('File exceeds 128 KiB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, bytesRead));
      if (text.includes('\0') || /-----BEGIN (?:[A-Z ]*PRIVATE KEY|CERTIFICATE)-----|"private_key"\s*:|(?:AKIA|ASIA)[A-Z0-9]{16}/.test(text)) throw new SafeError('Binary or likely credential content is blocked.');
      return { path: relative, text, sha256: digest(text), bytes: bytesRead };
    } finally { await file.close(); }
  }
  writable(relative: string) {
    this.validate(relative);
    if (!/^(client\/src|server\/src|shared)\/.+\.(js|jsx|ts|tsx|css)$/.test(relative)) throw new SafeError('Writes are restricted to existing client/src, server/src or shared source files.');
  }
  async files() {
    const files: string[] = []; let visited = 0; let truncated = false;
    const walk = async (directory: string, depth: number) => {
      if (depth > 8) { truncated = true; return; }
      const entries = await readdir(path.join(this.root, directory), { withFileTypes: true });
      entries.sort((a,b) => a.name.localeCompare(b.name));
      for (const entry of entries) {
        if (++visited > 4000 || files.length >= 500) { truncated = true; return; }
        if (entry.name.startsWith('.') || excluded.has(entry.name.toLowerCase()) || entry.isSymbolicLink()) continue;
        const relative = directory ? `${directory}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await walk(relative, depth + 1);
        else if (entry.isFile()) { try { this.validate(relative); files.push(relative); } catch { /* Exclude inaccessible types/secrets. */ } }
      }
    };
    await walk('', 0);
    return { files, truncated };
  }
}
export function publicError(error: unknown) {
  if (error instanceof SafeError) return error.message;
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === 'ENOENT') return 'File or proposal not found.';
  if (code === 'EACCES' || code === 'EPERM') return 'Access denied.';
  return 'Operation failed; no internal path or stack is returned.';
}
