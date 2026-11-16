// Full engine integration acceptance test against a REAL Gremory Engine checkout,
// a REAL Math SDK, real pnpm/Turborepo/Vite builds, a real Storybook server,
// real Git (a local bare repository stands in for GitHub) and the real
// Animation Studio. Only native file dialogs are answered by the test.
//
//   GS_ENGINE=/path/to/engine GS_MATH_SDK=/path/to/math-sdk xvfb-run -a node tests/e2e/integrations.mjs
//
// The engine copy gets apps/itest-ways (removed at the end, with pnpm-lock.yaml restored by git).
import { _electron as electron } from 'playwright';
import { mkdtemp, readFile, writeFile, mkdir, stat, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const ENGINE = process.env.GS_ENGINE;
const SDK = process.env.GS_MATH_SDK;
if (!ENGINE || !SDK) {
  console.log('GS_ENGINE and GS_MATH_SDK must be set; skipping the integration E2E.');
  process.exit(0);
}
const root = resolve(import.meta.dirname, '../..');
const work = await mkdtemp(join(tmpdir(), 'gs-int-e2e-'));
const userData = join(work, 'userData');
const projectsDir = join(work, 'Projects');
const dialogs = join(work, 'dialogs.json');
const shots = process.env.GS_SCREENSHOTS ?? join(work, 'screens');
const APP = 'itest-ways';
const appDir = join(ENGINE, 'apps', APP);
for (const d of [projectsDir, shots]) await mkdir(d, { recursive: true });
const extraArgs = process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : [];
const swiftshader = process.platform === 'linux' ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
const answer = (...a) => writeFile(dialogs, JSON.stringify(a));
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.com' } });
const exists = (p) => stat(p).then(() => true, () => false);
let n = 0;
const log = (m) => console.log(`  ${String(++n).padStart(2)}. ${m}`);
const t0 = Date.now();

if (await exists(appDir)) throw new Error(`${appDir} already exists; remove it first.`);

const app = await electron.launch({
  args: [join(root, 'out/main/index.js'), ...extraArgs, ...swiftshader],
  env: { ...process.env, GREMORY_STUDIO_USER_DATA: userData, GREMORY_STUDIO_E2E_DIALOGS: dialogs, ELECTRON_RENDERER_URL: '', GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.com' },
});
const page = await app.firstWindow();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewportSize({ width: 1440, height: 940 }).catch(() => undefined);
await page.getByRole('navigation').first().waitFor();
const shot = async (name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(shots, `${name}.png`) });
};
const taskDone = async (timeout = 900_000) => {
  const c = page.getByTestId('task-console');
  await c.waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="task-console"]');
    return el && el.getAttribute('data-status') !== 'running';
  }, null, { timeout });
  const status = await c.getAttribute('data-status');
  if (status !== 'succeeded') throw new Error(`Task ended ${status}: ${await c.innerText()}`);
};
const confirmOk = async () => {
  await page.getByTestId('confirm-ok').click();
};

try {
  console.log(`Integration E2E data: ${work}`);

  log('Settings → Engine Connection: a folder that isn’t the engine is refused');
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('engine-settings').waitFor();
  await answer(work);
  await page.getByTestId('engine-settings').getByRole('button', { name: /Browse/ }).click();
  await page.getByText('isn’t a Stake Web SDK monorepo').waitFor();

  log('Browse to the real engine: folder, templates, HUD, Node, pnpm and dependencies all check out (Ready)');
  await answer(ENGINE);
  await page.getByTestId('engine-settings').getByRole('button', { name: /Browse/ }).click();
  await page.getByTestId('engine-settings').getByTestId('health-ready').waitFor({ timeout: 120_000 });
  for (const id of ['folder', 'templates', 'hud', 'node', 'pnpm', 'deps']) {
    assert.equal(await page.locator(`[data-check="${id}"]`).getAttribute('data-state'), 'ok', `check ${id}`);
  }
  assert.equal(await page.getByTestId('engine-path').inputValue(), ENGINE);
  await shot('i01-engine-connection');

  log('The connection is remembered across restarts (settings file)');
  const saved = JSON.parse(await readFile(join(userData, 'settings.json'), 'utf8'));
  assert.equal(saved.engineRepositoryPath, ENGINE);

  log('Connect the Math SDK too');
  await answer(SDK);
  await page.getByRole('button', { name: 'Browse for SDK' }).click();
  await page.getByText('Math SDK connected.').waitFor({ timeout: 120_000 });

  log('Create Game wizard: Ways + maths project + frontend + Git repository, in one go');
  await page.getByTestId('sidebar-create').click();
  await page.getByTestId('wizard-name').fill('Itest Ways');
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('type-ways').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('theme-blank').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-location').fill(projectsDir);
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-setup').waitFor();
  await page.waitForFunction(() => !(document.querySelector('[data-testid="setup-engine"]')).disabled, null, { timeout: 60_000 });
  await page.getByTestId('setup-math').check();
  await page.getByTestId('setup-engine').check();
  await page.getByTestId('setup-github').check();
  await shot('i02-wizard-setup');
  await page.getByTestId('wizard-create').click();
  await page.getByTestId('project-title').waitFor({ timeout: 300_000 });
  const projectDir = join(projectsDir, APP);

  log('Generation copies the template into apps/itest-ways, adds the Gremory HUD and links it with pnpm install');
  await taskDone();
  await page.getByTestId('frontend-info').waitFor();
  const manifest = JSON.parse(await readFile(join(appDir, 'gremory.game.json'), 'utf8'));
  const reg = JSON.parse(await readFile(join(userData, 'projects.json'), 'utf8'));
  const projectId = reg.projects[0].id;
  assert.equal(manifest.id, projectId, 'shared identifier in the engine manifest');
  assert.equal(manifest.mechanic, 'ways');
  assert.equal(JSON.parse(await readFile(join(appDir, 'package.json'), 'utf8')).name, APP);
  assert.match(await readFile(join(appDir, 'src/components/Game.svelte'), 'utf8'), /<EngineHud/);
  assert.ok(await exists(join(appDir, 'node_modules')), 'workspace linked');
  assert.match(await readFile(join(ENGINE, 'pnpm-lock.yaml'), 'utf8'), /apps\/itest-ways:/);
  const links = JSON.parse(await readFile(join(projectDir, 'gremory.links.json'), 'utf8'));
  assert.equal(links.frontend.app, APP);
  assert.ok(await exists(join(projectDir, 'math', 'math.project.json')), 'maths project linked');
  assert.ok(await exists(join(projectDir, '.git')), 'git repository started');
  await shot('i03-frontend-created');

  log('Build with Turborepo: a fresh static build is produced and validated');
  await page.getByTestId('frontend-build').click();
  await taskDone();
  assert.doesNotMatch(await page.getByTestId('frontend-lastbuild').innerText(), /Not built/);
  assert.ok(await exists(join(appDir, 'build', 'index.html')));
  await page.getByRole('button', { name: 'Build log' }).click();
  await page.getByText(/Build OK/).first().waitFor();
  await page.keyboard.press('Escape');

  log('Save frontend build: copied to the chosen folder with BUILD-INFO.json (not labelled Stake-approved)');
  const exportDir = join(work, 'exports');
  await mkdir(exportDir);
  await answer(exportDir);
  await page.getByTestId('frontend-export').click();
  await page.getByTestId('frontend-exported').waitFor();
  const [exp] = await readdir(exportDir);
  assert.ok(await exists(join(exportDir, exp, 'build', 'index.html')));
  const info = JSON.parse(await readFile(join(exportDir, exp, 'BUILD-INFO.json'), 'utf8'));
  assert.match(info.note, /Not Stake-approved/);

  log('Preview: Storybook starts on a free port Studio chose, and its stories load');
  await page.getByTestId('frontend-preview').click();
  await page.getByTestId('sb-start').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="storybook-panel"]')?.getAttribute('data-status') === 'running', null, { timeout: 420_000 });
  await page.locator('[data-story="mode-base-book--random"]').waitFor({ timeout: 60_000 });
  const badge = await page.getByTestId('storybook-panel').getByText(/Running on port/).innerText();
  const port = Number(/port (\d+)/.exec(badge)[1]);
  assert.ok(port >= 6101, `port ${port}`);

  log('The embedded preview is isolated: localhost only, no Node, no preload API');
  await page.locator('[data-story="mode-base-book--random"]').click();
  let previewUrl = null;
  for (let i = 0; i < 60 && !previewUrl; i++) {
    await page.waitForTimeout(1000);
    previewUrl = await app.evaluate(({ webContents }) => webContents.getAllWebContents().map((w) => w.getURL()).find((u) => u.includes('iframe.html')) ?? null);
  }
  assert.match(previewUrl, /^http:\/\/(localhost|127\.0\.0\.1):\d+\/iframe\.html\?id=mode-base-book--random/);
  const isolation = await app.evaluate(async ({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => x.getURL().includes('iframe.html'));
    return w.executeJavaScript('[typeof require, typeof process, typeof window.gremory].join(",")');
  });
  assert.equal(isolation, 'undefined,undefined,undefined');
  // Wait for the game to load, press the story's Action button, then capture the preview itself.
  await page.waitForTimeout(40_000);
  await app.evaluate(({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => x.getURL().includes('iframe.html'));
    w.sendInputEvent({ type: 'mouseDown', x: 25, y: 15, button: 'left', clickCount: 1 });
    w.sendInputEvent({ type: 'mouseUp', x: 25, y: 15, button: 'left', clickCount: 1 });
  });
  await page.waitForTimeout(8000);
  const png = await app.evaluate(async ({ webContents }) => {
    const w = webContents.getAllWebContents().find((x) => x.getURL().includes('iframe.html'));
    return (await w.capturePage()).toPNG().toString('base64');
  });
  await writeFile(join(shots, 'i04-preview-embedded.png'), Buffer.from(png, 'base64'));
  await shot('i05-preview-panel');

  log('Stop: the Storybook process tree is gone and the port is free');
  await page.getByTestId('sb-stop').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="storybook-panel"]')?.getAttribute('data-status') === 'stopped', null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  const stillUp = await fetch(`http://127.0.0.1:${port}/index.json`).then(() => true, () => false);
  assert.equal(stillUp, false, 'Storybook still answering after Stop');

  log('Animation Studio: new animation, add a shape, apply presets, play and scrub the GSAP timeline');
  await page.getByTestId('project-tab-animation').click();
  await page.getByTestId('animation-studio').waitFor();
  await page.getByTestId('anim-new').click();
  await page.getByTestId('anim-new-name').fill('Itest Pop');
  await page.getByTestId('anim-new-create').click();
  await page.getByTestId('anim-add-shape').click();
  await page.locator('[data-preset="symbol-pop"]').click();
  await page.locator('[data-preset="win-celebration"]').click();
  await page.getByTestId('anim-scrub').fill('0.15');
  await page.waitForTimeout(300);
  const sx = Number(await page.locator('[data-prop="scaleX"]').inputValue());
  assert.ok(sx > 1.1, `scaleX at 0.15 s should be popped, got ${sx}`);
  await page.getByTestId('anim-play').click();
  await page.waitForTimeout(700);
  const playedTo = Number((await page.getByTestId('anim-time').innerText()).split(' ')[0]);
  assert.ok(playedTo > 0.15, `timeline played (time ${playedTo})`);
  await shot('i06-animation-studio');

  log('Save writes animations/*.anim.json in the game project');
  await page.getByTestId('anim-save').click();
  await page.getByText('Animation saved.').waitFor();
  const animFiles = (await readdir(join(projectDir, 'animations'))).filter((f) => f.endsWith('.anim.json'));
  assert.equal(animFiles.length, 1);
  const anim = JSON.parse(await readFile(join(projectDir, 'animations', animFiles[0]), 'utf8'));
  assert.ok(anim.layers.length >= 13, 'shape + 12 celebration stars');
  assert.ok(anim.layers[0].tracks.scaleX.length >= 3);

  log('Sprite sheet: real frames rendered and packed (PNG + atlas JSON)');
  await page.getByRole('button', { name: /Sprite sheet/ }).click();
  const sheet = join(work, 'sheet.png');
  await answer(sheet);
  await page.getByRole('button', { name: /Render and save/ }).click();
  await page.getByText(/Sprite sheet saved/).waitFor({ timeout: 120_000 });
  const atlas = JSON.parse(await readFile(join(work, 'sheet.json'), 'utf8'));
  const frames = Object.keys(atlas.frames).length;
  assert.equal(frames, Math.round(anim.duration * 30));
  const pngBuf = await readFile(sheet);
  assert.equal(pngBuf.readUInt32BE(0), 0x89504e47);

  log('Add to game: animation, runtime and engine-version gsap/pixi.js deps written into the frontend, then pnpm install');
  await page.getByTestId('anim-add-to-game').click();
  await page.getByTestId('confirm-ok').waitFor();
  await confirmOk();
  assert.ok(await exists(join(appDir, 'src', 'animations', `${anim.id}.json`)));
  assert.ok(await exists(join(appDir, 'src', 'animations', 'gremoryAnimation.ts')));
  const appPkg = JSON.parse(await readFile(join(appDir, 'package.json'), 'utf8'));
  assert.equal(appPkg.dependencies.gsap, '3.15.1');
  assert.equal(appPkg.dependencies['pixi.js'], '8.8.1');
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('engine-settings').getByTestId('task-console').waitFor({ timeout: 60_000 });
  await taskDone();
  // The generated runtime compiles inside the game: build again with it imported.
  await writeFile(join(appDir, 'src', 'animations', 'index.ts'), `export { buildAnimation } from './gremoryAnimation';\nimport doc from './${anim.id}.json';\nexport { doc };\n`);
  const gameFile = join(appDir, 'src', 'components', 'Game.svelte');
  const game = await readFile(gameFile, 'utf8');
  await writeFile(gameFile, game.replace("<script lang=\"ts\">", "<script lang=\"ts\">\n\timport { buildAnimation, doc as itestAnim } from '../animations';\n\tvoid buildAnimation; void itestAnim;"));

  log('Git (game project): initialised by the wizard, no remote yet');
  await page.getByTestId('nav-games').click();
  await page.getByText('Itest Ways').first().click();
  await page.getByTestId('project-tab-git').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'no-remote', null, { timeout: 30_000 });
  // A local bare repository plays GitHub.
  const bare = join(work, 'remote.git');
  execFileSync('git', ['init', '--bare', '-b', 'main', bare]);
  git(projectDir, 'remote', 'add', 'origin', bare);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'local-changes', null, { timeout: 30_000 });

  log('Secret protection: a file with a token is refused');
  await writeFile(join(projectDir, 'notes.txt'), 'token = "ghp_' + 'a'.repeat(36) + '"\n');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.getByText('notes.txt').waitFor();
  await page.getByTestId('git-message').fill('Try to commit a secret');
  await page.getByTestId('git-commit').click();
  await page.getByText(/look like they contain credentials/).waitFor();
  assert.throws(() => git(projectDir, 'rev-parse', 'HEAD'), 'nothing was committed');
  await rm(join(projectDir, 'notes.txt'));

  log('Commit everything, then push (after confirmation) → up to date');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForTimeout(500);
  await page.getByTestId('git-message').fill('Initial game project');
  await page.getByTestId('git-commit').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'unpushed', null, { timeout: 30_000 });
  await page.getByTestId('git-push').click();
  await confirmOk();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'up-to-date', null, { timeout: 60_000 });
  assert.match(git(bare, 'log', '--oneline', 'main'), /Initial game project/);
  await shot('i07-git-up-to-date');

  log('Remote changes are detected and pulled');
  const other = join(work, 'teammate');
  execFileSync('git', ['clone', '-q', bare, other]);
  await writeFile(join(other, 'TEAM.md'), 'from a teammate\n');
  git(other, 'add', 'TEAM.md');
  git(other, 'commit', '-qm', 'Teammate change');
  git(other, 'push', '-q', 'origin', 'main');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'remote-changes', null, { timeout: 60_000 });
  await page.getByTestId('git-pull').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'up-to-date', null, { timeout: 60_000 });
  assert.ok(await exists(join(projectDir, 'TEAM.md')));

  log('Conflicting edits are reported as a conflict (never force-pushed)');
  await writeFile(join(other, 'TEAM.md'), 'teammate edit\n');
  git(other, 'commit', '-qam', 'Teammate edit');
  git(other, 'push', '-q', 'origin', 'main');
  await writeFile(join(projectDir, 'TEAM.md'), 'my edit\n');
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.getByText('TEAM.md').waitFor();
  await page.getByTestId('git-message').fill('My edit');
  await page.getByTestId('git-commit').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'diverged', null, { timeout: 60_000 });
  assert.equal(await page.getByTestId('git-push').isDisabled(), true, 'push disabled while diverged');
  await page.getByTestId('git-pull').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="git-status"]')?.getAttribute('data-state') === 'conflict', null, { timeout: 60_000 });
  await shot('i08-git-conflict');
  git(projectDir, 'merge', '--abort');

  log('Git (frontend): the engine repository view is scoped to apps/itest-ways');
  await page.getByTestId('git-target-engine').click();
  await page.waitForFunction(() => /apps\/itest-ways/.test(document.querySelector('[data-testid="git-status"]')?.textContent ?? ''), null, { timeout: 30_000 });

  log('Frontend still builds with the added animation runtime imported');
  await page.getByTestId('project-tab-frontend').click();
  await page.getByTestId('frontend-build').click();
  await taskDone();

  log('Settings → Integration health reflects every integration');
  await page.getByTestId('nav-settings').click();
  await page.getByTestId('integration-health').waitFor();
  await page.locator('[data-integration="engine"] [data-testid^="health-"]').waitFor();
  assert.equal(await page.locator('[data-integration="engine"] [data-testid="health-ready"]').count(), 1);
  assert.equal(await page.locator('[data-integration="math"] [data-testid="health-ready"]').count() + await page.locator('[data-integration="math"] [data-testid="health-configuration-required"]').count(), 1);
  await shot('i09-integration-health');

  log('Quit with Storybook running: no orphaned processes');
  await page.getByTestId('nav-testing').click();
  await page.getByTestId('sb-app').selectOption(APP);
  await page.getByTestId('sb-start').click();
  await page.waitForFunction(() => ['running', 'starting'].includes(document.querySelector('[data-testid="storybook-panel"]')?.getAttribute('data-status') ?? ''), null, { timeout: 30_000 });
  await page.waitForTimeout(5000);
  assert.deepEqual(errors, [], `renderer errors: ${errors.join(' | ')}`);
} finally {
  await app.close().catch(() => undefined);
  await new Promise((r) => setTimeout(r, 3000));
  let orphans = '';
  try {
    orphans = execFileSync('pgrep', ['-af', `storybook dev.*`], { encoding: 'utf8' }).split('\n').filter((l) => l.includes(APP) || l.includes('61')).join('\n');
  } catch {
    orphans = '';
  }
  if (!process.env.KEEP) {
    await rm(appDir, { recursive: true, force: true });
    try {
      execFileSync('git', ['-C', ENGINE, 'checkout', '--', 'pnpm-lock.yaml']);
    } catch {
      /* not a git checkout */
    }
  }
  if (orphans.trim()) {
    console.error(`Orphaned Storybook processes:\n${orphans}`);
    process.exitCode = 1;
  }
}
console.log(`\nIntegration E2E passed in ${Math.round((Date.now() - t0) / 1000)}s. Screenshots: ${shots}`);
