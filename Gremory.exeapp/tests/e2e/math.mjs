// Math Studio end-to-end test against a REAL Stake Engine Math SDK checkout.
//
//   GS_MATH_SDK=/path/to/math-sdk node tests/e2e/math.mjs     (Linux: xvfb-run -a …)
//
// Requires: the SDK with a working Python environment (env/ or .venv/), and
// Rust/Cargo for the optimisation step. Nothing is mocked: every number
// checked here comes from the SDK's own output.
import { _electron as electron } from 'playwright';
import { mkdtemp, readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const SDK = process.env.GS_MATH_SDK;
if (!SDK) {
  console.log('GS_MATH_SDK not set; skipping Math Studio E2E.');
  process.exit(0);
}
const root = resolve(import.meta.dirname, '../..');
const work = await mkdtemp(join(tmpdir(), 'gs-math-e2e-'));
const userData = join(work, 'userData');
const projectsDir = join(work, 'Projects');
const mathRoot = join(work, 'MathOutput');
const exportDir = join(work, 'Exports');
const dialogs = join(work, 'dialogs.json');
const shots = process.env.GS_SCREENSHOTS ?? join(work, 'screens');
for (const d of [projectsDir, exportDir, shots]) await mkdir(d, { recursive: true });
const extraArgs = process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : [];
const answer = (...a) => writeFile(dialogs, JSON.stringify(a));

let n = 0;
const log = (m) => console.log(`  ${String(++n).padStart(2)}. ${m}`);
const t0 = Date.now();

async function launch() {
  const app = await electron.launch({
    args: [join(root, 'out/main/index.js'), ...extraArgs],
    env: { ...process.env, GREMORY_STUDIO_USER_DATA: userData, GREMORY_STUDIO_E2E_DIALOGS: dialogs, ELECTRON_RENDERER_URL: '' },
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 }).catch(() => undefined);
  await page.getByRole('navigation').first().waitFor();
  return { app, page, errors };
}
const shot = async (page, name) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(shots, `${name}.png`), fullPage: false });
};
async function waitForJob(page, timeoutMs) {
  // Wait until no job is running (the Cancel button disappears).
  await page.getByTestId('sim-cancel').waitFor({ timeout: 20_000 });
  await page.getByTestId('sim-cancel').waitFor({ state: 'detached', timeout: timeoutMs });
}

console.log(`Math E2E data: ${work}\nSDK: ${SDK}`);
let { app, page, errors } = await launch();
await page.evaluate((r) => window.gremory.settings.update({ mathWorkspaceRoot: r }), mathRoot);

// ------------------------------------------------------------------ Milestone A
log('Settings → Math SDK Connection: Browse for SDK, then health checks');
await page.getByTestId('nav-settings').click();
await page.getByTestId('math-sdk-settings').waitFor();
await answer(SDK);
await page.getByRole('button', { name: 'Browse for SDK' }).click();
await page.getByText('Math SDK connected.').waitFor({ timeout: 120_000 });
const overall = await page.getByTestId('math-overall').innerText();
assert.ok(['Connected', 'Connected with warnings'].includes(overall), `connection: ${overall}`);
await page.getByTestId('math-sdk-settings').scrollIntoViewIfNeeded();
await shot(page, 'm01-sdk-connection');
const health = await page.getByTestId('math-health').innerText();
assert.match(health, /SDK import test/);
assert.match(health, /All SDK modules load from the selected folder/);

log('Test Connection re-runs the probe');
await page.getByTestId('math-test').click();
await page.getByTestId('math-test').isEnabled();

log('Create a Ways game and open Math Studio from it');
await page.getByTestId('sidebar-create').click();
await page.getByTestId('wizard-name').fill('Math Test Ways');
await page.getByTestId('wizard-next').click();
await page.getByTestId('type-ways').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('theme-festive').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-location').fill(projectsDir);
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-create').click();
await page.getByTestId('project-math').click();

log('Set up maths from the official 0_0_ways example (copied, SDK untouched)');
await page.getByTestId('adopt-0_0_ways').waitFor({ timeout: 60_000 });
await shot(page, 'm02-setup');
await page.getByTestId('adopt-0_0_ways').click();
await page.getByTestId('math-tab-dashboard').waitFor({ timeout: 180_000 });
const gameDir = join(projectsDir, 'math-test-ways', 'math', 'game', '0_0_ways');
assert.ok(existsSync(join(gameDir, 'game_config.py')));
assert.ok(!existsSync(join(gameDir, 'library')));
await shot(page, 'm03-dashboard');

log('Math Builder shows the configuration loaded by the SDK');
await page.getByTestId('math-tab-builder').click();
await page.getByText('Bet modes and simulation criteria').waitFor({ timeout: 120_000 });
await shot(page, 'm04-mechanics');

// ------------------------------------------------------------------ Milestone B
log('Simulation: 1,000 spins per mode, real SDK, live log');
await page.getByTestId('math-tab-simulation').click();
await page.getByTestId('size-base').selectOption('1000');
await page.getByTestId('size-bonus').selectOption('1000');
await page.getByTestId('sim-start').click();
await page.getByTestId('sim-log').waitFor({ state: 'attached', timeout: 30_000 });
await shot(page, 'm05-sim-running');
await waitForJob(page, 300_000);
await page.getByTestId('sim-summary').waitFor({ timeout: 30_000 });
await shot(page, 'm06-sim-done');
const summary1 = await page.getByTestId('sim-summary').innerText();
assert.match(summary1, /base/);
assert.match(summary1, /1,000/);

log('Cancel a 1,000,000-spin run and confirm no Python processes remain');
await page.getByTestId('size-base').selectOption('1000000');
await page.getByTestId('mode-bonus').uncheck();
await page.getByTestId('sim-start').click();
await page.getByTestId('sim-progress').waitFor({ timeout: 120_000 });
await shot(page, 'm07-sim-progress');
await page.getByTestId('sim-cancel').click();
await page.getByTestId('sim-cancel').waitFor({ state: 'detached', timeout: 60_000 });
await page.waitForTimeout(2500);
const leftovers = (() => {
  try {
    return execFileSync('pgrep', ['-f', 'gs_run.py']).toString().trim();
  } catch {
    return '';
  }
})();
assert.equal(leftovers, '', `orphaned processes: ${leftovers}`);
await page.getByTestId('mode-bonus').check();

log('Simulation with optimisation (10,000 per mode) — the SDK’s Rust optimiser');
await page.getByTestId('size-base').selectOption('10000');
await page.getByTestId('size-bonus').selectOption('10000');
await page.getByTestId('opt-optimization').check();
await page.getByTestId('sim-start').click();
await waitForJob(page, 900_000);
await page.getByTestId('sim-summary').waitFor();
const summary2 = await page.getByTestId('sim-summary').innerText();
console.log('     ' + summary2.replace(/\n/g, ' | '));
assert.match(summary2, /96\.\d{3}%/);
await shot(page, 'm08-sim-optimised');

log('Official run.py, unchanged');
await page.getByTestId('runner-official').click();
await page.getByTestId('sim-start').click();
await waitForJob(page, 900_000);
await page.getByTestId('sim-summary').waitFor();
await shot(page, 'm09-official');

await page.getByTestId('math-tab-history').click();
const history = await page.getByTestId('history-table').innerText();
assert.match(history, /Cancelled/);
assert.match(history, /Completed/);

// ------------------------------------------------------------------ Analytics
log('Analytics: weighted RTP and the outcome inspector');
await page.getByTestId('math-tab-results').click();
await page.getByTestId('analytics-run').waitFor();
const runOpts = await page.getByTestId('analytics-run').locator('option').allInnerTexts();
const optimisedIdx = runOpts.findIndex((o) => o.includes('optimised'));
assert.ok(optimisedIdx >= 0);
await page.getByTestId('analytics-run').selectOption({ index: optimisedIdx });
const rtp = await page.getByTestId('stat-rtp').innerText();
assert.match(rtp, /^96\.\d{3}%$/);
await page.getByTestId('outcome-id').fill('0');
await page.getByTestId('outcome-go').click();
await page.getByTestId('outcome').waitFor({ timeout: 60_000 });
await shot(page, 'm10-analytics');

// ------------------------------------------------------------------ Milestone C
log('Publishing: validate the optimised build');
await page.getByTestId('math-tab-publishing').click();
const pubOpts = await page.getByTestId('publish-run').locator('option').allInnerTexts();
await page.getByTestId('publish-run').selectOption({ index: pubOpts.findIndex((o) => !o.includes('run.py')) >= 0 ? 1 : 0 });
// choose the optimised studio run explicitly by its id from analytics
await page.getByTestId('publish-validate').click();
await page.getByTestId('validation-report').waitFor({ timeout: 600_000 });
await page.waitForFunction(() => !document.querySelector('[data-testid="publish-validate"]')?.textContent?.includes('Validating'), null, { timeout: 600_000 });
await shot(page, 'm11-validation');
const report = await page.getByTestId('validation-report').innerText();
console.log('     ' + report.split('\n').slice(0, 2).join(' | '));
assert.match(report, /Locally validated/);

log('Save Publish Files to a chosen folder');
await answer(exportDir);
await page.getByTestId('publish-save').click();
await page.getByTestId('publish-confirm').click();
await page.getByTestId('publish-saved').waitFor({ timeout: 120_000 });
const saved = (await readdir(exportDir)).sort();
console.log('     ' + saved.join(', '));
const folder = saved.find((f) => !f.includes('.') || (!f.endsWith('.json') && !f.startsWith('.')));
assert.ok(folder);
const payload = (await readdir(join(exportDir, folder))).sort();
assert.deepEqual(payload, ['books_base.jsonl.zst', 'books_bonus.jsonl.zst', 'index.json', 'lookUpTable_base_0.csv', 'lookUpTable_bonus_0.csv']);
assert.ok(saved.includes(`${folder}.manifest.json`));
await shot(page, 'm12-saved');

log('Export Publish ZIP (and refuse to overwrite it)');
const zipPath = join(exportDir, 'package.zip');
await answer(zipPath);
await page.getByTestId('publish-zip').click();
await page.getByTestId('publish-confirm').click();
await page.getByText('Publish ZIP exported and verified.').waitFor({ timeout: 120_000 });
const pyCheck = execFileSync('python3', ['-c', `import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip(), sorted(z.namelist()))`, zipPath]).toString().trim();
console.log('     ' + pyCheck);
assert.match(pyCheck, /^None /);
await answer(zipPath);
await page.getByTestId('publish-zip').click();
await page.getByTestId('publish-confirm').click();
await page.getByText('never overwrites').waitFor({ timeout: 30_000 });
assert.equal(await page.getByTestId('publish-status').innerText(), 'Exported');

assert.deepEqual(errors, []);
await app.close();

// ------------------------------------------------------------------ Persistence
log('Restart: the maths project, run history, results and exports are still there');
({ app, page, errors } = await launch());
await page.getByTestId('nav-math').click();
await page.getByTestId('math-tab-dashboard').waitFor({ timeout: 60_000 });
await page.getByTestId('math-tab-history').click();
const rows = await page.getByTestId('history-table').locator('tbody tr').count();
assert.ok(rows >= 4, `history rows ${rows}`);
await page.getByTestId('math-tab-publishing').click();
await page.getByText('Export history').waitFor();
await shot(page, 'm13-after-restart');
const mp = JSON.parse(await readFile(join(projectsDir, 'math-test-ways', 'math', 'math.project.json'), 'utf8'));
assert.ok(!JSON.stringify(mp).includes(mathRoot), 'project file must not contain machine-specific output paths');
assert.deepEqual(errors, []);
await app.close();

console.log(`\nMath Studio E2E passed in ${Math.round((Date.now() - t0) / 1000)}s. Screenshots: ${shots}`);
