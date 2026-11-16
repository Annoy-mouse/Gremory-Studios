// Parser tests against REAL Stake Engine Math SDK output (tests/fixtures/sdk-0_0_ways-100),
// plus malformed and incomplete variants of the same files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile, truncate, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { collectResults, findOutcome } from '../../src/main/math/analytics.ts';
import { validatePublishFolder } from '../../src/main/math/publish.ts';

const FIXTURE = resolve(import.meta.dirname, '../fixtures/sdk-0_0_ways-100/library');

async function copyFixture(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'gs-fix-'));
  await cp(FIXTURE, dir, { recursive: true });
  return dir;
}

test('results from real SDK output agree with the SDK’s own stats_summary.json', async () => {
  const sdk = JSON.parse(await readFile(join(FIXTURE, 'stats_summary.json'), 'utf8')) as Record<string, Record<string, number>>;
  const results = await collectResults(FIXTURE);
  assert.deepEqual(results.map((r) => r.name), ['base', 'bonus']);
  for (const r of results) {
    const s = sdk[r.name];
    assert.ok(r.weighted, `${r.name} weighted`);
    // stats_summary.json rounds to 3 decimals (≥1) or 4 significant figures (<1).
    assert.ok(Math.abs(r.weighted.rtp - s.rtp) <= Math.max(0.0006, Math.abs(s.rtp) * 0.0006), `${r.name} rtp ${r.weighted.rtp} vs ${s.rtp}`);
    assert.ok(Math.abs(r.weighted.stdDev - s.std) <= Math.max(0.0006, s.std * 0.0006), `${r.name} std ${r.weighted.stdDev} vs ${s.std}`);
    assert.ok(Math.abs(1 / r.weighted.hitFrequency - s.non_zero_hr) <= 0.01, `${r.name} hit rate`);
    assert.equal(r.weighted.maxWinX, s.max_win / 100);
    assert.equal(r.weighted.outcomes, s.num_events);
    assert.ok(r.raw && r.raw.outcomes === 100);
    assert.ok(r.events && r.events.length > 0);
  }
  // Every bonus-buy round starts with a free spin trigger.
  const bonus = results.find((r) => r.name === 'bonus')!;
  assert.equal(bonus.bonus?.probability, 1);
  assert.deepEqual(bonus.bonus?.eventTypes, ['freeSpinTrigger']);
});

test('outcome lookup returns the recorded events', async () => {
  const o = await findOutcome(join(FIXTURE, 'publish_files'), 'bonus', 0);
  assert.ok(o);
  assert.equal(o.id, 0);
  assert.ok(o.eventTypes.includes('freeSpinTrigger'));
  assert.ok(o.probability !== null && o.probability > 0);
  assert.equal(await findOutcome(join(FIXTURE, 'publish_files'), 'bonus', 999_999), null);
});

test('validation passes the real package', async () => {
  const v = await validatePublishFolder(join(FIXTURE, 'publish_files'), FIXTURE);
  assert.deepEqual(v.checks.filter((c) => c.level === 'fail').map((c) => c.detail), []);
  assert.equal(v.files.length, 5);
});

test('truncated books are detected', async () => {
  const dir = await copyFixture();
  const book = join(dir, 'publish_files', 'books_bonus.jsonl.zst');
  await truncate(book, Math.floor((await stat(book)).size / 2));
  const v = await validatePublishFolder(join(dir, 'publish_files'), dir);
  assert.ok(v.checks.some((c) => c.level === 'fail' && c.mode === 'bonus'), 'expected a failure for the bonus books');
  // Results collection must not throw on a broken book; it reports what it can.
  const r = await collectResults(dir);
  assert.equal(r.find((m) => m.name === 'bonus')?.events, null);
});

test('malformed lookup tables are detected', async () => {
  const dir = await copyFixture();
  const lut = join(dir, 'publish_files', 'lookUpTable_base_0.csv');
  const lines = (await readFile(lut, 'utf8')).trim().split('\n');
  lines[3] = '3,12,15'; // payout not a multiple of 10 (and differs from the book)
  await writeFile(lut, lines.join('\n') + '\n');
  const v = await validatePublishFolder(join(dir, 'publish_files'), dir);
  const fails = v.checks.filter((c) => c.level === 'fail').map((c) => c.id);
  assert.ok(fails.some((id) => id.startsWith('lut-format-base')));
  assert.ok(fails.some((id) => id.startsWith('match-base')));
  assert.ok(fails.some((id) => id.startsWith('hash-lookUpTable_base_0.csv')));
});

test('broken or incomplete index.json is detected', async () => {
  const a = await copyFixture();
  await writeFile(join(a, 'publish_files', 'index.json'), '{"modes": [');
  assert.equal((await validatePublishFolder(join(a, 'publish_files'), a)).checks[0].level, 'fail');

  const b = await copyFixture();
  const idx = JSON.parse(await readFile(join(b, 'publish_files', 'index.json'), 'utf8'));
  idx.modes[1].events = 'books_missing.jsonl.zst';
  await writeFile(join(b, 'publish_files', 'index.json'), JSON.stringify(idx));
  const v = await validatePublishFolder(join(b, 'publish_files'), b);
  assert.ok(v.checks.some((c) => c.level === 'fail' && /missing/.test(c.detail)));
});
