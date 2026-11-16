// Phase 2 acceptance test: Math Studio dashboard, Simulation Centre, live monitor,
// results, history (compare / rerun / remove) and persistence, against a REAL
// Stake Engine Math SDK. Nothing is mocked except native file dialogs.
//
//   GS_MATH_SDK=/path/to/math-sdk node tests/e2e/phase2.mjs     (Linux: xvfb-run -a …)
import { _electron as electron } from 'playwright';
import { mkdtemp, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const SDK = process.env.GS_MATH_SDK;
if (!SDK) {
  console.log('GS_MATH_SDK not set; skipping Phase 2 E2E.');
  process.exit(0);
}
const root = resolve(import.meta.dirname, '../..');
const work = await mkdtemp(join(tmpdir(), 'gs-p2-'));
const userData = join(work, 'userData');
const projectsDir = join(work, 'Projects');
const mathRoot = join(work, 'MathOutput');
const dialogs = join(work, 'dialogs.json');
const shots = process.env.GS_SCREENSHOTS ?? join(work, 'screens');
for (const d of [projectsDir, shots]) await mkdir(d, { recursive: true });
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
  await page.screenshot({ path: join(shots, `${name}.png`) });
};
async function runToEnd(page, timeoutMs = 300_000) {
  await page.getByTestId('sim-start').click();
  await page.getByTestId('sim-cancel').waitFor({ timeout: 30_000 });
  await page.getByTestId('sim-cancel').waitFor({ state: 'detached', timeout: timeoutMs });
  await page.getByTestId('sim-final').waitFor();
}
/** Independent weighted RTP straight from a lookup table file (id,weight,payout). */
async function lutRtp(file, cost) {
  let w = 0n;
  let wx = 0n;
  for await (const line of createInterface({ input: createReadStream(file) })) {
    if (!line.trim()) continue;
    const [, weight, payout] = line.split(',');
    w += BigInt(weight);
    wx += BigInt(weight) * BigInt(payout);
  }
  return Number(wx) / Number(w) / 100 / cost;
}
async function mathProject() {
  return JSON.parse(await readFile(join(projectsDir, 'phase-two-ways', 'math', 'math.project.json'), 'utf8'));
}
async function projectId() {
  const reg = JSON.parse(await readFile(join(userData, 'projects.json'), 'utf8'));
  return reg.projects[0].id;
}

console.log(`Phase 2 E2E data: ${work}`);
let { app, page, errors } = await launch();
await page.evaluate((r) => window.gremory.settings.update({ mathWorkspaceRoot: r }), mathRoot);

log('Invalid SDK path is rejected with a clear message');
await page.getByTestId('nav-settings').click();
await page.getByTestId('math-sdk-settings').waitFor();
await answer(work);
await page.getByRole('button', { name: 'Browse for SDK' }).click();
await page.getByText('not a Stake Engine Math SDK').waitFor({ timeout: 30_000 });

log('Real SDK connects');
await answer(SDK);
await page.getByRole('button', { name: 'Browse for SDK' }).click();
await page.getByText('Math SDK connected.').waitFor({ timeout: 120_000 });

log('Create a game; Math Studio offers to connect a maths project');
await page.getByTestId('sidebar-create').click();
await page.getByTestId('wizard-name').fill('Phase Two Ways');
await page.getByTestId('wizard-next').click();
await page.getByTestId('type-ways').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('theme-blank').click();
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-location').fill(projectsDir);
await page.getByTestId('wizard-next').click();
await page.getByTestId('wizard-create').click();
await page.getByTestId('nav-math').click();
await page.getByTestId('adopt-0_0_ways').waitFor({ timeout: 60_000 });

log('Linking a folder that is not an SDK game is refused');
await answer(work);
await page.getByRole('button', { name: /Import from another folder/ }).click();
await page.getByText('has no game_config.py').waitFor();

log('Link the official 0_0_ways example (validated by loading it with the SDK)');
await page.getByTestId('adopt-0_0_ways').click();
await page.getByTestId('dash-overview').waitFor({ timeout: 180_000 });
const overview0 = await page.getByTestId('dash-overview').innerText();
assert.match(overview0, /Not simulated/);
assert.match(overview0, /Not calculated/);
assert.match(await page.getByTestId('dash-system').innerText(), /Connected/);
await shot(page, 'p01-dashboard-empty');

log('Run Simulation → 100 simulations per mode in the live monitor');
await page.getByTestId('dash-run').click();
await page.getByTestId('size-base').selectOption('100');
await page.getByTestId('size-bonus').selectOption('100');
await page.getByTestId('sim-start').click();
await page.getByTestId('sim-cancel').waitFor({ timeout: 30_000 });
await page.getByTestId('sim-monitor').getByText('Phase Two Ways').waitFor();
await shot(page, 'p02-monitor');
await page.getByTestId('sim-cancel').waitFor({ state: 'detached', timeout: 300_000 });
await page.getByTestId('sim-summary').waitFor();
assert.match(await page.getByTestId('sim-final').innerText(), /Simulation finished/);
await page.locator('.console summary').click();
const logText = await page.getByTestId('sim-log').innerText();
assert.match(logText, /Creating books for 0_0_ways in base/);
await shot(page, 'p03-finished');

log('View logs and View results work');
await page.getByTestId('sim-view-log').click();
await page.getByRole('dialog').getByText('Creating books').first().waitFor();
await page.keyboard.press('Escape');
await page.getByTestId('sim-view-results').click();

log('Displayed RTP matches the SDK output on disk');
const mp1 = await mathProject();
const run100 = mp1.simulationHistory[0];
assert.equal(run100.status, 'succeeded');
const pid = await projectId();
const lib = join(mathRoot, 'projects', pid, 'runs', run100.id, 'library');
const expected = await lutRtp(join(lib, 'publish_files', 'lookUpTable_base_0.csv'), 1);
const sdkStats = JSON.parse(await readFile(join(lib, 'stats_summary.json'), 'utf8'));
const shown = Number((await page.getByTestId('stat-rtp').innerText()).replace(/[%,]/g, '')) / 100;
console.log(`     displayed ${shown}  independent ${expected}  SDK ${sdkStats.base.rtp}`);
assert.ok(Math.abs(shown - expected) < 0.000006, 'display vs independent calculation');
assert.ok(Math.abs(expected - sdkStats.base.rtp) <= Math.max(0.0006, expected * 0.0006), 'independent vs SDK');
assert.equal(await page.getByTestId('stat-outcomes').innerText(), '100');
await shot(page, 'p04-results');

log('Run 1,000 simulations per mode');
await page.getByTestId('math-tab-simulation').click();
await page.getByTestId('size-base').selectOption('1000');
await page.getByTestId('size-bonus').selectOption('1000');
await runToEnd(page);
assert.match(await page.getByTestId('sim-summary').innerText(), /1,000/);

log('Cancel a 1,000,000-simulation run');
await page.getByTestId('size-base').selectOption('1000000');
await page.getByTestId('mode-bonus').uncheck();
await page.getByTestId('sim-start').click();
await page.getByTestId('sim-progress').waitFor({ timeout: 120_000 });
await page.getByTestId('sim-cancel').click();
await page.getByTestId('sim-cancel').waitFor({ state: 'detached', timeout: 60_000 });
assert.match(await page.getByTestId('sim-final').innerText(), /Cancelled/);

log('History: compare two runs');
await page.getByTestId('math-tab-history').click();
const mp2 = await mathProject();
const [cancelled, run1000] = mp2.simulationHistory;
assert.equal(cancelled.status, 'cancelled');
assert.equal(run1000.status, 'succeeded');
await page.getByTestId(`cmp-${run100.id}`).check();
await page.getByTestId(`cmp-${run1000.id}`).check();
await page.getByTestId('history-compare').waitFor();
assert.match(await page.getByTestId('history-compare').innerText(), /Weighted RTP/);
await shot(page, 'p05-compare');

log('History: run again loads the saved configuration');
await page.getByTestId(`rerun-${run100.id}`).click();
await page.getByTestId('size-base').waitFor();
assert.equal(await page.getByTestId('size-base').inputValue(), '100');
assert.ok(await page.getByTestId('mode-bonus').isChecked());

log('History: remove a record (and its local output) after confirmation');
await page.getByTestId('math-tab-history').click();
await page.getByTestId(`remove-${run100.id}`).click();
await page.getByRole('dialog').getByRole('checkbox').check();
await page.getByTestId('remove-confirm').click();
await page.getByText('Run record removed.').waitFor();
assert.equal(await page.getByTestId(`remove-${run100.id}`).count(), 0);
assert.equal(await stat(lib).then(() => true, () => false), false);
assert.deepEqual(errors, []);
await app.close();

log('Restart: history and results persist');
({ app, page, errors } = await launch());
await page.getByTestId('nav-math').click();
await page.getByTestId('math-tab-history').click();
const hist = await page.getByTestId('history-table').innerText();
assert.match(hist, new RegExp(run1000.id));
assert.match(hist, /Cancelled/);
await page.getByTestId('math-tab-results').click();
await page.getByTestId('stat-rtp').waitFor();
await page.getByTestId('math-tab-dashboard').click();
const overview1 = await page.getByTestId('dash-overview').innerText();
assert.doesNotMatch(overview1, /Not simulated/);
await shot(page, 'p06-dashboard-after-restart');
assert.deepEqual(errors, []);
await app.close();

console.log(`\nPhase 2 E2E passed in ${Math.round((Date.now() - t0) / 1000)}s. Screenshots: ${shots}`);
