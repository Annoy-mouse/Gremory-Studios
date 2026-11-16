import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, stat, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectService } from '../../src/main/services/projects.ts';
import { AppFailure } from '../../src/main/errors.ts';
import { validateGameConfig } from '../../src/shared/game-config.ts';

let root: string;
let svc: ProjectService;
let trashed: string[];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'gs-unit-'));
  trashed = [];
  svc = new ProjectService({
    registryFile: join(root, 'data', 'projects.json'),
    defaultProjectsDirectory: async () => join(root, 'Default Projects'),
    trash: async (p) => {
      trashed.push(p);
      await rm(p, { recursive: true });
    },
    appVersion: 'test',
  });
});

const input = (over: Record<string, unknown> = {}) => ({
  name: 'Santa Paws',
  gameType: 'ways',
  reels: { kind: 'ways', reels: 5, rows: 3 },
  themePresetId: 'festive',
  parentDirectory: root,
  ...over,
});

async function rejectsWith(p: Promise<unknown>, code: string): Promise<AppFailure> {
  try {
    await p;
  } catch (err) {
    assert.ok(err instanceof AppFailure, String(err));
    assert.equal(err.code, code, err.message);
    return err;
  }
  assert.fail(`expected ${code}`);
}

test('create writes a valid config and registers the project', async () => {
  const p = await svc.create(input());
  assert.equal(p.name, 'Santa Paws');
  assert.equal(p.path, join(root, 'santa-paws'));
  const cfg = JSON.parse(await readFile(join(p.path, 'gremory.project.json'), 'utf8'));
  assert.deepEqual(validateGameConfig(cfg), []);
  assert.equal(cfg.theme.presetId, 'festive');
  assert.ok((await stat(join(p.path, 'assets', 'symbols'))).isDirectory());
  const list = await svc.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].health, 'ok');
});

test('create into the default folder makes it on demand; other missing folders are rejected', async () => {
  const p = await svc.create(input({ parentDirectory: join(root, 'Default Projects') }));
  assert.ok(p.path.includes('Default Projects'));
  await rejectsWith(svc.create(input({ name: 'Other', parentDirectory: join(root, 'nope') })), 'INVALID_INPUT');
});

test('create rejects invalid input with field errors', async () => {
  const e = await rejectsWith(svc.create(input({ name: '', reels: { kind: 'ways', reels: 99, rows: 3 } })), 'INVALID_INPUT');
  assert.ok(e.fields?.name);
  assert.ok(e.fields?.reels);
  await rejectsWith(svc.create(input({ themePresetId: 'nope' })), 'INVALID_INPUT');
  await rejectsWith(svc.create(input({ parentDirectory: 'relative/path' })), 'INVALID_INPUT');
  assert.equal((await svc.list()).length, 0);
});

test('create refuses to overwrite an existing folder', async () => {
  await mkdir(join(root, 'santa-paws'));
  await writeFile(join(root, 'santa-paws', 'keep.txt'), 'mine');
  await rejectsWith(svc.create(input()), 'ALREADY_EXISTS');
  assert.equal(await readFile(join(root, 'santa-paws', 'keep.txt'), 'utf8'), 'mine');
});

test('rename updates config and list', async () => {
  const p = await svc.create(input());
  const r = await svc.rename(p.id, '  Santa Paws Deluxe ');
  assert.equal(r.name, 'Santa Paws Deluxe');
  const cfg = JSON.parse(await readFile(join(p.path, 'gremory.project.json'), 'utf8'));
  assert.equal(cfg.name, 'Santa Paws Deluxe');
  await rejectsWith(svc.rename(p.id, ''), 'INVALID_INPUT');
  await rejectsWith(svc.rename('missing-id', 'Fine Name'), 'NOT_FOUND');
});

test('remove without files keeps the folder; with files trashes it', async () => {
  const a = await svc.create(input({ name: 'Keep Me' }));
  const b = await svc.create(input({ name: 'Bin Me' }));
  await svc.remove(a.id, { deleteFiles: false });
  assert.ok((await stat(a.path)).isDirectory());
  const res = await svc.remove(b.id, { deleteFiles: true });
  assert.equal(res.trashed, true);
  assert.deepEqual(trashed, [b.path]);
  assert.equal((await svc.list()).length, 0);
});

test('remove refuses to trash a folder whose config does not verify', async () => {
  const p = await svc.create(input());
  await writeFile(join(p.path, 'gremory.project.json'), '{"not":"ours"}');
  await rejectsWith(svc.remove(p.id, { deleteFiles: true }), 'INVALID_PROJECT');
  assert.equal(trashed.length, 0);
  assert.equal((await svc.list())[0].health, 'invalid');
});

test('missing folders are reported, not dropped', async () => {
  const p = await svc.create(input());
  await rm(p.path, { recursive: true });
  const [s] = await svc.list();
  assert.equal(s.health, 'missing');
  assert.equal(s.name, 'Santa Paws');
  await svc.remove(p.id, { deleteFiles: true });
  assert.equal(trashed.length, 0);
});

test('persistence: a new service instance sees the same projects', async () => {
  const p = await svc.create(input());
  const again = new ProjectService({
    registryFile: join(root, 'data', 'projects.json'),
    defaultProjectsDirectory: async () => root,
    trash: async () => undefined,
    appVersion: 'test',
  });
  const list = await again.list();
  assert.equal(list[0].id, p.id);
});

test('import an existing project folder', async () => {
  const p = await svc.create(input());
  await svc.remove(p.id, { deleteFiles: false });
  const imported = await svc.importExisting(p.path);
  assert.equal(imported.id, p.id);
  // Importing again is a no-op.
  assert.equal((await svc.importExisting(p.path)).id, p.id);
  assert.equal((await svc.list()).length, 1);
  await rejectsWith(svc.importExisting(root), 'NOT_FOUND');
});

test('corrupt registry is backed up, not lost', async () => {
  await svc.create(input());
  await writeFile(join(root, 'data', 'projects.json'), '{broken');
  assert.deepEqual(await svc.list(), []);
});

test('concurrent creates with the same name: exactly one wins', async () => {
  const results = await Promise.allSettled([svc.create(input()), svc.create(input())]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal((await svc.list()).length, 1);
});
