import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

/** Folders never copied from a game source: generated output and Python caches. */
export const SOURCE_EXCLUDES = new Set(['library', '__pycache__', '.pytest_cache', 'target']);

/** Recursively copy a folder, skipping excluded directory names. */
export async function copyTree(from: string, to: string, excludes: Set<string> = SOURCE_EXCLUDES): Promise<void> {
  await mkdir(to, { recursive: true });
  await cp(from, to, {
    recursive: true,
    force: true,
    filter: (src) => {
      const rel = relative(from, src);
      if (!rel) return true;
      return !rel.split(sep).some((part) => excludes.has(part));
    },
  });
}

export async function listFilesRecursive(dir: string, excludes: Set<string> = SOURCE_EXCLUDES): Promise<string[]> {
  const out: string[] = [];
  async function walk(d: string): Promise<void> {
    const entries = await readdir(d, { withFileTypes: true });
    for (const e of entries) {
      if (excludes.has(e.name)) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) await walk(p);
      else if (e.isFile()) out.push(p);
    }
  }
  await walk(dir);
  return out.sort();
}

export function sha256File(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256');
    createReadStream(path)
      .on('data', (d) => h.update(d))
      .on('end', () => resolve(h.digest('hex')))
      .on('error', reject);
  });
}

/** Hash of a source tree: relative paths and file contents (line endings normalised so Git autocrlf doesn't change it). */
export async function hashTree(dir: string): Promise<string> {
  const h = createHash('sha256');
  for (const f of await listFilesRecursive(dir)) {
    const rel = relative(dir, f).split(sep).join('/');
    h.update(rel + '\0');
    const buf = await import('node:fs/promises').then((m) => m.readFile(f));
    h.update(buf.toString('binary').replace(/\r\n/g, '\n'));
    h.update('\0');
  }
  return h.digest('hex');
}

export async function dirSize(dir: string): Promise<{ files: number; bytes: number }> {
  let files = 0;
  let bytes = 0;
  for (const f of await listFilesRecursive(dir, new Set())) {
    files++;
    bytes += (await stat(f)).size;
  }
  return { files, bytes };
}

export async function removeDir(p: string): Promise<void> {
  await rm(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
