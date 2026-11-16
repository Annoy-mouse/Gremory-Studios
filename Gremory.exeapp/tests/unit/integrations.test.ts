import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { compareVersions, satisfies } from '../../src/main/engine/toolchain.ts';
import { isSafeAppName } from '../../src/shared/engine.ts';
import { copyTemplate, personaliseApp, sampleBooks, templateSymbols, validateAppName, inspectBuild } from '../../src/main/engine/frontend.ts';
import { githubWebUrl, parsePorcelain, scanForCommit } from '../../src/main/git/service.ts';
import { isNameWithOwner, isSafeBranch } from '../../src/shared/git.ts';
import { sampleTrack, validateDoc, defaultBase, type AnimationDoc } from '../../src/shared/animation.ts';
import { imageSize } from '../../src/main/animation/image.ts';
import { validBounds } from '../../src/main/engine/bounds.ts';

const fixtureBooks = resolve(import.meta.dirname, '../fixtures/sdk-0_0_ways-100/library/publish_files');

test('version ranges from package.json "engines"', () => {
  assert.ok(compareVersions('22.16.0', '22.12.1') > 0);
  assert.ok(compareVersions('v20.1.0', '22.0.0') < 0);
  assert.equal(satisfies('22.16.0', '>=22.16.0'), true);
  assert.equal(satisfies('22.15.9', '>=22.16.0'), false);
  assert.equal(satisfies('20.11.0', '^20.10'), true);
  assert.equal(satisfies('22.1.0', '20 || 22'), true);
  assert.equal(satisfies('18.0.0', '20 || 22'), false);
  assert.equal(satisfies('1.0.0', undefined), true);
});

test('app names are safe folder and package names, never templates', () => {
  assert.equal(isSafeAppName('santa-paws-2'), true);
  for (const bad of ['Santa', 'a', '../x', 'a--b', '-a', 'a b', 'x'.repeat(49)]) assert.equal(isSafeAppName(bad), false, bad);
  assert.match(validateAppName('/e', 'ways') ?? '', /template/);
  assert.equal(validateAppName('/e', 'my-game'), null);
});

/** A minimal template app shaped like the engine's (Game.svelte with a <UI> block, config, stories). */
async function template(): Promise<string> {
  const d = await mkdtemp(join(tmpdir(), 'gs-tpl-'));
  await mkdir(join(d, 'src', 'components'), { recursive: true });
  await mkdir(join(d, 'src', 'game'), { recursive: true });
  await mkdir(join(d, 'src', 'stories', 'data'), { recursive: true });
  await mkdir(join(d, 'node_modules', 'x'), { recursive: true });
  await mkdir(join(d, 'build'), { recursive: true });
  await writeFile(join(d, 'package.json'), JSON.stringify({ name: 'ways', version: '0.0.0', scripts: { build: 'vite build' } }, null, '\t'));
  await writeFile(
    join(d, 'src', 'game', 'config.ts'),
    `export default {\n\tgameID: '0_0_ways',\n\tsymbols: {\n\t\tW: {\n\t\t\tx: 1,\n\t\t},\n\t\tH1: {},\n\t\tH2: {},\n\t\tH3: {},\n\t\tH4: {},\n\t\tH5: {},\n\t\tL1: {},\n\t\tL2: {},\n\t\tL3: {},\n\t\tL4: {},\n\t\tS: {},\n\t},\n\tnumReels: 5,\n\tnumRows: [3, 3, 3, 3, 3],\n};\n`,
  );
  await writeFile(
    join(d, 'src', 'components', 'Game.svelte'),
    `<script lang="ts">\n\timport { UI, UiGameName } from 'components-ui-pixi';\n\timport { GameVersion, Modals } from 'components-ui-html';\n\n\tconst context = getContext();\n</script>\n\n<App>\n\t{#if x}\n\t\t<UI>\n\t\t\t{#snippet gameName()}\n\t\t\t\t<UiGameName name="WAYS GAME" />\n\t\t\t{/snippet}\n\t\t</UI>\n\t{/if}\n</App>\n\n<Modals>\n\t{#snippet version()}\n\t\t<GameVersion version="0.0.0" />\n\t{/snippet}\n</Modals>\n`,
  );
  return d;
}

test('copying a template skips node_modules and build output', async () => {
  const t = await template();
  const out = join(await mkdtemp(join(tmpdir(), 'gs-out-')), 'my-game');
  await copyTemplate(t, out);
  await assert.rejects(readFile(join(out, 'node_modules', 'x')));
  await assert.rejects(readFile(join(out, 'build')));
  assert.ok(await readFile(join(out, 'src', 'game', 'config.ts'), 'utf8'));
  // never overwrites
  await assert.rejects(copyTemplate(t, out));
});

test('personalising swaps the Pixi HUD for the Gremory HUD and renames the package', async () => {
  const t = await template();
  const changed = await personaliseApp(t, { app: 'my-game', title: 'My "Game"', mechanic: 'ways', hud: true, hudInfo: { title: 'My Game', rtp: '96.00%' } });
  assert.deepEqual(changed, ['package.json', 'src/components/Game.svelte']);
  assert.equal(JSON.parse(await readFile(join(t, 'package.json'), 'utf8')).name, 'my-game');
  const g = await readFile(join(t, 'src', 'components', 'Game.svelte'), 'utf8');
  assert.doesNotMatch(g, /<UI>/);
  assert.doesNotMatch(g, /components-ui-pixi/);
  assert.match(g, /<EngineHud info=\{hudInfo\} historyKey="my-game-history" \/>/);
  assert.match(g, /rtp: "96.00%"/);
  assert.match(g, /<GameVersion version="0.1.0" \/>/);

  const t2 = await template();
  await personaliseApp(t2, { app: 'my-game', title: 'My Game', mechanic: 'ways', hud: false, hudInfo: { title: 'x' } });
  assert.match(await readFile(join(t2, 'src', 'components', 'Game.svelte'), 'utf8'), /<UiGameName name="MY GAME" \/>/);
});

test('recorded Math SDK books are sampled only when they fit the template', async () => {
  const t = await template();
  const symbols = await templateSymbols(t);
  assert.deepEqual([...symbols].sort(), ['H1', 'H2', 'H3', 'H4', 'H5', 'L1', 'L2', 'L3', 'L4', 'S', 'W']);
  const ok = await sampleBooks(fixtureBooks, 'base', symbols, 5, 40);
  assert.equal(ok.problem, null);
  assert.ok(ok.books.length > 5 && ok.books.length <= 40);
  assert.ok(ok.books.some((b) => b.payoutMultiplier > 0));
  assert.match((await sampleBooks(fixtureBooks, 'base', symbols, 6, 40)).problem ?? '', /5 reels; the template has 6/);
  assert.match((await sampleBooks(fixtureBooks, 'base', new Set(['W']), 5, 40)).problem ?? '', /isn’t in the template/);
  assert.match((await sampleBooks(fixtureBooks, 'nope', symbols, 5, 40)).problem ?? '', /no “nope” mode/);
});

test('a build is only accepted with an index.html that loads scripts', async () => {
  const d = await mkdtemp(join(tmpdir(), 'gs-b-'));
  assert.equal((await inspectBuild(join(d, 'missing'))).ok, false);
  await writeFile(join(d, 'index.html'), '<html></html>');
  assert.match((await inspectBuild(d)).problem ?? '', /no scripts/);
  await writeFile(join(d, 'index.html'), '<script type="module" src="./a.js"></script>');
  assert.equal((await inspectBuild(d)).ok, true);
});

test('git porcelain v2 parsing, GitHub URLs and names', () => {
  const raw = ['# branch.oid abc', '# branch.head main', '# branch.upstream origin/main', '# branch.ab +2 -1', '1 .M N... 100644 100644 100644 a b src/my file.ts', '2 R. N... 100644 100644 100644 a b R100 new.ts', 'old.ts', 'u UU N... 100644 100644 100644 100644 a b c conflict.ts', '? untracked.txt', ''].join('\0');
  const p = parsePorcelain(raw);
  assert.equal(p.branch, 'main');
  assert.equal(p.upstream, 'origin/main');
  assert.equal(p.ahead, 2);
  assert.equal(p.behind, 1);
  assert.deepEqual(p.files.map((f) => [f.code, f.path]), [[' M', 'src/my file.ts'], ['R ', 'new.ts'], ['UU', 'conflict.ts'], ['??', 'untracked.txt']]);
  assert.equal(githubWebUrl('https://github.com/gremory/santa.git'), 'https://github.com/gremory/santa');
  assert.equal(githubWebUrl('git@github.com:gremory/santa.git'), 'https://github.com/gremory/santa');
  assert.equal(githubWebUrl('/tmp/remote.git'), null);
  assert.equal(isNameWithOwner('gremory-studios/santa-paws'), true);
  assert.equal(isNameWithOwner('../etc'), false);
  assert.equal(isSafeBranch('feature/new-hud'), true);
  for (const b of ['-x', 'a..b', 'a/', 'x.lock', 'a b']) assert.equal(isSafeBranch(b), false, b);
});

test('commit scan flags credentials and large files, not ordinary files', async () => {
  const d = await mkdtemp(join(tmpdir(), 'gs-scan-'));
  await writeFile(join(d, '.env'), 'X=1');
  await writeFile(join(d, 'config.ts'), `export const token = "ghp_${'a'.repeat(36)}";`);
  await writeFile(join(d, 'key.txt'), '-----BEGIN RSA PRIVATE KEY-----\nabc');
  await writeFile(join(d, 'fine.ts'), 'export const x = 1;');
  await writeFile(join(d, 'big.bin'), Buffer.alloc(11 * 1024 * 1024));
  const w = await scanForCommit(d, ['.env', 'config.ts', 'key.txt', 'fine.ts', 'big.bin', 'missing.ts']);
  const by = (p: string) => w.filter((x) => x.path === p).map((x) => x.kind);
  assert.deepEqual(by('.env'), ['secret']);
  assert.deepEqual(by('config.ts'), ['secret']);
  assert.deepEqual(by('key.txt'), ['secret']);
  assert.deepEqual(by('fine.ts'), []);
  assert.deepEqual(by('big.bin'), ['large']);
});

test('GitService status against a real repository and a local bare remote', async () => {
  const { GitService } = await import('../../src/main/git/service.ts');
  const d = await mkdtemp(join(tmpdir(), 'gs-git-'));
  const repo = join(d, 'game');
  const bare = join(d, 'remote.git');
  await mkdir(repo);
  const env = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@e', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@e' };
  Object.assign(process.env, env);
  execFileSync('git', ['init', '--bare', '-b', 'main', bare]);
  const svc = new GitService({ projectPath: async () => repo, enginePath: async () => '', frontendApp: async () => null, saveGithubLink: async () => {}, chooseFolder: async () => null, openUrl: async () => {}, importProject: async () => false });
  assert.equal((await svc.status('p', 'project')).state, 'no-repo');
  await svc.init('p');
  await writeFile(join(repo, 'a.txt'), 'a');
  execFileSync('git', ['-C', repo, 'remote', 'add', 'origin', bare]);
  let s = await svc.status('p', 'project');
  assert.equal(s.state, 'local-changes');
  s = await svc.commit('p', 'project', ['a.txt', '.gitignore'], 'first', false);
  assert.equal(s.state, 'unpushed');
  await assert.rejects(svc.commit('p', 'project', ['../outside.txt'], 'x', false), /outside the repository/);
  s = await svc.push('p', 'project');
  assert.equal(s.state, 'up-to-date');
  assert.equal((await svc.log('p', 'project'))[0].subject, 'first');
});

test('animation documents: validation and keyframe sampling', () => {
  const doc: AnimationDoc = {
    $schema: 'gremory-studio/animation',
    schemaVersion: 1,
    id: 'pop-1',
    name: 'Pop',
    width: 512,
    height: 512,
    background: '#000000',
    duration: 1,
    loop: false,
    speed: 1,
    layers: [{ id: 'a', name: 'A', asset: 'h1.png', shape: null, color: '#fff', width: 10, height: 10, pivotX: 0.5, pivotY: 0.5, visible: true, locked: false, blend: 'normal', base: defaultBase(), tracks: { scaleX: [{ t: 0, value: 1, ease: 'none' }, { t: 0.5, value: 2, ease: 'none' }] } }],
    createdAt: '',
    updatedAt: '',
    preset: null,
  };
  assert.deepEqual(validateDoc(doc), []);
  assert.ok(validateDoc({ ...doc, id: '../x' }).length);
  assert.ok(validateDoc({ ...doc, layers: [{ ...doc.layers[0], asset: '../../etc/passwd' }] }).length);
  assert.ok(validateDoc({ ...doc, layers: [{ ...doc.layers[0], tracks: { scaleX: [{ t: 0, value: 1, ease: 'evil()' as never }] } }] }).length);
  const lin = (_: unknown, p: number) => p;
  const tr = doc.layers[0].tracks.scaleX;
  assert.equal(sampleTrack(tr, 5, -1, lin), 1);
  assert.equal(sampleTrack(tr, 5, 0.25, lin), 1.5);
  assert.equal(sampleTrack(tr, 5, 3, lin), 2);
  assert.equal(sampleTrack(undefined, 5, 0.3, lin), 5);
});

test('image headers and preview bounds', async () => {
  const png = Buffer.alloc(32);
  png.writeUInt32BE(0x89504e47, 0);
  png.writeUInt32BE(300, 16);
  png.writeUInt32BE(200, 20);
  assert.deepEqual(imageSize(png), { width: 300, height: 200 });
  assert.equal(imageSize(Buffer.from('not an image at all, really not')), null);
  assert.deepEqual(validBounds({ x: 10.4, y: -3, width: 100, height: 50 }), { x: 10, y: 0, width: 100, height: 50 });
  assert.equal(validBounds({ x: 'a' }), null);
  void cp;
});
