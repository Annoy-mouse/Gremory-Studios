// End-to-end test: drives the real built app through Playwright's Electron
// support. Uses an isolated data folder so it never touches real projects.
//
//   pnpm test:e2e            (Linux CI needs: xvfb-run -a pnpm test:e2e)
import { _electron as electron } from 'playwright';
import { mkdtemp, readFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '../..');
const work = await mkdtemp(join(tmpdir(), 'gs-e2e-'));
const userData = join(work, 'userData');
const projectsDir = join(work, 'Projects');
const shots = process.env.GS_SCREENSHOTS ?? join(work, 'screens');
await mkdir(projectsDir, { recursive: true });
await mkdir(shots, { recursive: true });

const extraArgs = process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : [];

let step = 0;
const log = (msg) => console.log(`  ${String(++step).padStart(2)}. ${msg}`);

async function launch() {
  const app = await electron.launch({
    args: [join(root, 'out/main/index.js'), ...extraArgs],
    env: { ...process.env, GREMORY_STUDIO_USER_DATA: userData, ELECTRON_RENDERER_URL: '' },
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1360, height: 860 }).catch(() => undefined);
  await page.getByRole('navigation').first().waitFor();
  return { app, page, errors };
}

// Let entry animations finish so screenshots show the settled UI.
const shot = async (page, name) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(shots, `${name}.png`) });
};

console.log(`E2E data folder: ${work}`);

// ---------------------------------------------------------------- run 1
let { app, page, errors } = await launch();

log('security: renderer has no Node/Electron access, only window.gremory');
const exposure = await page.evaluate(() => ({
  require: typeof window.require,
  process: typeof window.process,
  gremory: typeof window.gremory,
  frozen: Object.isFrozen(window.gremory),
}));
assert.deepEqual(exposure, { require: 'undefined', process: 'undefined', gremory: 'object', frozen: true });

log('security: external links outside the allowlist are refused');
const ext = await page.evaluate(() => window.gremory.system.openExternal('https://evil.example.com'));
assert.equal(ext.ok, false);
assert.equal(ext.error.code, 'FORBIDDEN');

log('dashboard shows empty state');
await page.getByTestId('dashboard-empty').waitFor();
await shot(page, '01-dashboard-empty');

log('navigation: every module opens');
const expectations = {
  games: 'My Games',
  assets: 'Asset Library',
  animation: 'Animation Studio',
  sound: 'Sound Studio',
  themes: 'Theme Library',
  testing: 'Testing',
  settings: 'Settings',
  help: 'Help & Docs',
  dashboard: 'What will you build today?',
};
for (const [id, heading] of Object.entries(expectations)) {
  await page.getByTestId(`nav-${id}`).click();
  await page.getByRole('heading', { level: 1, name: heading }).waitFor();
  assert.equal(await page.getByTestId(`nav-${id}`).getAttribute('aria-current'), 'page');
  if (['assets', 'animation', 'sound', 'testing'].includes(id)) {
    await page.getByText('This area isn’t built yet').waitFor();
    if (id === 'animation') await shot(page, '02-coming-soon');
  }
  if (id === 'settings') {
    await page.getByTestId('engine-found').or(page.getByTestId('engine-missing')).waitFor();
    await shot(page, '03-settings');
  }
}

log('sidebar collapses and the state persists');
await page.getByTestId('sidebar-toggle').click();
await page.waitForFunction(() => document.querySelector('aside')?.classList.contains('collapsed'));
await shot(page, '04-sidebar-collapsed');
await page.keyboard.press('Control+b');
await page.waitForFunction(() => !document.querySelector('aside')?.classList.contains('collapsed'));
await page.getByTestId('sidebar-toggle').click(); // leave collapsed to check after restart

log('wizard: validation blocks an empty name');
await page.getByTestId('sidebar-create').click();
await page.getByRole('heading', { name: 'Create a new game' }).waitFor();
assert.equal(await page.getByTestId('wizard-next').isDisabled(), true);
await page.getByTestId('wizard-name').fill('a');
await page.getByTestId('wizard-name').blur();
await page.getByText('Use at least 2 characters.').waitFor();

log('wizard: name → type → reels → theme → location');
await page.getByTestId('wizard-name').fill('Santa Paws Deluxe');
await shot(page, '05-wizard-name');
await page.keyboard.press('Enter');
await page.getByTestId('type-ways').click();
await shot(page, '06-wizard-type');
await page.getByTestId('wizard-next').click();
await page.getByRole('radio', { name: /6 × 4/ }).click();
assert.match(await page.getByTestId('reels-summary').innerText(), /4,096 ways/);
await page.getByLabel('Increase Rows').click();
assert.match(await page.getByTestId('reels-summary').innerText(), /6 × 5 · 15,625 ways/);
await shot(page, '07-wizard-reels');
await page.getByTestId('wizard-next').click();
await page.getByTestId('theme-festive').click();
await shot(page, '08-wizard-theme');
await page.getByTestId('wizard-next').click();

log('wizard: a missing folder is rejected with a clear message');
await page.getByTestId('wizard-location').fill(join(work, 'does-not-exist'));
await page.getByTestId('wizard-next').click();
await page.getByTestId('location-error').waitFor();
await page.getByTestId('wizard-location').fill(projectsDir);
await page.getByTestId('wizard-next').click();

log('wizard: go back, change the type, settings are kept per type');
await page.getByTestId('review-name').waitFor();
await page.getByTestId('step-type').click();
await page.getByTestId('type-cluster').click();
await page.getByTestId('wizard-next').click();
assert.match(await page.getByTestId('reels-summary').innerText(), /7 × 7/);
await page.getByTestId('wizard-back').click();
await page.getByTestId('type-ways').click();
await page.getByTestId('wizard-next').click();
assert.match(await page.getByTestId('reels-summary').innerText(), /6 × 5/);
for (let i = 0; i < 3; i++) await page.getByTestId('wizard-next').click();
await page.getByTestId('review-name').waitFor();
assert.equal(await page.getByTestId('review-name').innerText(), 'Santa Paws Deluxe');
await shot(page, '09-wizard-review');

log('wizard: create the project');
await page.getByTestId('wizard-create').click();
await page.getByTestId('project-title').waitFor();
assert.equal(await page.getByTestId('project-title').innerText(), 'Santa Paws Deluxe');
await shot(page, '10-project');

const projectPath = join(projectsDir, 'santa-paws-deluxe');
const cfg = JSON.parse(await readFile(join(projectPath, 'gremory.project.json'), 'utf8'));
assert.equal(cfg.gameType, 'ways');
assert.deepEqual(cfg.reels, { kind: 'ways', reels: 6, rows: 5 });
assert.equal(cfg.theme.presetId, 'festive');
assert.ok((await stat(join(projectPath, 'assets', 'audio'))).isDirectory());

log('duplicate folder name is refused');
await page.getByTestId('sidebar-create').click();
await page.getByTestId('wizard-name').fill('Santa Paws Deluxe');
await page.getByTestId('wizard-next').click();
await page.getByTestId('type-lines').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('theme-blank').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-location').fill(projectsDir);
await page.getByTestId('wizard-next').click();
await page.getByTestId('location-error').waitFor();
assert.match(await page.getByTestId('location-error').innerText(), /already exists/);

log('leaving the wizard asks before discarding');
await page.getByTestId('nav-dashboard').click();
await page.getByRole('dialog', { name: 'Discard this game?' }).waitFor();
await page.getByRole('button', { name: 'Keep editing' }).click();
await page.getByTestId('step-name').click();
await page.getByTestId('wizard-name').fill('Lucky Lines');
for (let i = 0; i < 5; i++) await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-create').click();
await page.getByTestId('project-title').waitFor();

log('rename from the project page');
await page.getByTestId('project-rename').click();
await page.getByTestId('rename-input').fill('');
await page.getByText('Enter a game name.').waitFor();
await page.getByTestId('rename-input').fill('Lucky Lines Gold');
await shot(page, '11-rename');
await page.getByTestId('rename-confirm').click();
await page.getByRole('heading', { level: 1, name: 'Lucky Lines Gold' }).waitFor();
const cfg2 = JSON.parse(await readFile(join(projectsDir, 'lucky-lines', 'gremory.project.json'), 'utf8'));
assert.equal(cfg2.name, 'Lucky Lines Gold');

log('My Games lists both, filter works');
await page.getByTestId('nav-games').click();
await page.getByTestId('games-grid').waitFor();
assert.equal(await page.getByTestId('project-card').count(), 2);
await page.getByRole('radio', { name: 'Lines' }).click();
assert.equal(await page.getByTestId('project-card').count(), 1);
await page.getByRole('radio', { name: 'All' }).click();
await shot(page, '12-my-games');

assert.deepEqual(errors, [], `renderer errors: ${errors.join('\n')}`);
await app.close();

// ---------------------------------------------------------------- run 2: persistence
log('restart: projects, names and sidebar state persist');
({ app, page, errors } = await launch());
await page.waitForFunction(() => document.querySelector('aside')?.classList.contains('collapsed'));
await page.getByTestId('project-card').first().waitFor();
const names = await page.getByTestId('project-name').allInnerTexts();
assert.deepEqual(names.sort(), ['Lucky Lines Gold', 'Santa Paws Deluxe']);
await page.keyboard.press('Control+b');
await shot(page, '13-dashboard-after-restart');

log('remove from list keeps files on disk');
await page.getByTestId('nav-games').click();
const card = page.getByTestId('project-card').filter({ hasText: 'Lucky Lines Gold' });
await card.getByTestId('card-delete').click();
await page.getByRole('dialog', { name: 'Remove game' }).waitFor();
await shot(page, '14-delete-dialog');
await page.getByTestId('delete-confirm').click();
await page.getByText('was removed from your list').waitFor();
assert.equal(await page.getByTestId('project-card').count(), 1);
assert.ok(existsSync(join(projectsDir, 'lucky-lines', 'gremory.project.json')));

log('delete with files moves the folder to the trash (or reports why not)');
await page.getByTestId('card-delete').click();
await page.getByTestId('delete-files').check();
await page.getByTestId('delete-confirm').click();
const trashedOk = await page
  .getByText('moved to the Recycle Bin')
  .waitFor({ timeout: 5000 })
  .then(() => true)
  .catch(() => false);
if (trashedOk) {
  assert.equal(existsSync(projectPath), false);
  console.log('     (moved to trash)');
} else {
  // Headless Linux may have no trash service; the app must say so and keep the files.
  const msg = await page.getByRole('alert').innerText();
  console.log(`     (trash unavailable here: ${msg.trim()})`);
  assert.ok(existsSync(projectPath));
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByTestId('card-delete').click();
  await page.getByTestId('delete-confirm').click();
}
await page.getByText('No games yet').waitFor();
assert.deepEqual(errors, [], `renderer errors: ${errors.join('\n')}`);
await app.close();

// ---------------------------------------------------------------- run 3
log('restart: removals persist');
({ app, page, errors } = await launch());
await page.getByTestId('dashboard-empty').waitFor();
await app.close();

console.log(`\nAll E2E checks passed. Screenshots: ${shots}`);
