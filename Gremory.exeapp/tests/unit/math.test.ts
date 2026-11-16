import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { checkSimSplit } from '../../src/shared/math.ts';
import { weightedStats } from '../../src/main/math/analytics.ts';
import { validatePublishFolder } from '../../src/main/math/publish.ts';
import { verifyZip, writeZip } from '../../src/main/math/zip.ts';

test('checkSimSplit mirrors the SDK thread/batch arithmetic', () => {
  assert.deepEqual(checkSimSplit(1000, 10, 50000).ok, true);
  assert.deepEqual(checkSimSplit(1_000_000, 10, 50000).ok, true);
  const bad = checkSimSplit(1000, 6, 50000);
  assert.equal(bad.ok, false);
  assert.equal(bad.actual, 996);
  assert.equal(bad.suggestion % 6, 0);
  // Python round(2.5) == 2 (banker's rounding)
  assert.equal(checkSimSplit(250_000, 2, 50_000).ok, true);
});

/** A tiny, hand-checkable publish folder in the SDK's format. */
async function fixture(opts: { tamperPayout?: boolean; truncate?: boolean } = {}) {
  const lib = await mkdtemp(join(tmpdir(), 'gs-pub-'));
  const pub = join(lib, 'publish_files');
  await mkdir(pub, { recursive: true });
  await mkdir(join(lib, 'configs'));
  // weights 6,3,1 ; payouts 0×, 2×, 10× → RTP = (3*2 + 1*10)/10 = 1.6
  const rows = [
    [0, 6, 0],
    [1, 3, 200],
    [2, 1, 1000],
  ];
  await writeFile(join(pub, 'lookUpTable_base_0.csv'), rows.map((r) => r.join(',')).join('\n') + '\n');
  const books = rows
    .map(([id, , p]) =>
      JSON.stringify({ id, payoutMultiplier: opts.tamperPayout && id === 2 ? 990 : p, events: [{ index: 0, type: 'reveal' }, ...(p > 500 ? [{ index: 1, type: 'freeSpinTrigger' }] : [])] }),
    )
    .join('\n');
  let z = zstdCompressSync(Buffer.from(books + '\n'));
  if (opts.truncate) z = z.subarray(0, z.length - 6);
  await writeFile(join(pub, 'books_base.jsonl.zst'), z);
  await writeFile(join(pub, 'index.json'), JSON.stringify({ modes: [{ name: 'base', cost: 1.0, events: 'books_base.jsonl.zst', weights: 'lookUpTable_base_0.csv' }] }));
  await writeFile(join(lib, 'configs', 'config.json'), JSON.stringify({ bookShelfConfig: [{ name: 'base', maxWin: 5000 }] }));
  return { lib, pub };
}

test('weighted statistics match a hand calculation', async () => {
  const { pub } = await fixture();
  const s = await weightedStats(join(pub, 'lookUpTable_base_0.csv'), 1);
  assert.equal(s.outcomes, 3);
  assert.equal(s.totalWeight, '10');
  assert.ok(Math.abs(s.rtp - 1.6) < 1e-12);
  assert.ok(Math.abs(s.hitFrequency - 0.4) < 1e-12);
  // E[x²] = (3*4 + 1*100)/10 = 11.2 ; Var = 11.2 - 2.56 = 8.64 ; sd = 2.939…
  assert.ok(Math.abs(s.variance - 8.64) < 1e-9);
  assert.equal(s.maxWinX, 10);
});

test('publish validation passes a consistent package and measures events', async () => {
  const { lib, pub } = await fixture();
  const v = await validatePublishFolder(pub, lib);
  assert.deepEqual(v.checks.filter((c) => c.level === 'fail'), []);
  assert.equal(v.modes[0].eventTypes.find((e) => e.type === 'freeSpinTrigger')?.probability, 0.1);
  assert.equal(v.files.length, 3);
});

test('publish validation catches payout mismatches and truncated books', async () => {
  const a = await fixture({ tamperPayout: true });
  const va = await validatePublishFolder(a.pub, a.lib);
  assert.ok(va.checks.some((c) => c.level === 'fail' && /mismatch/.test(c.detail)));
  const b = await fixture({ truncate: true });
  const vb = await validatePublishFolder(b.pub, b.lib);
  assert.ok(vb.checks.some((c) => c.level === 'fail' && /truncated|could not be read/.test(c.detail)));
});

test('zip writer produces an archive whose CRCs verify', async () => {
  const { pub } = await fixture();
  const out = join(pub, '..', 'p.zip');
  await writeZip(out, ['index.json', 'lookUpTable_base_0.csv', 'books_base.jsonl.zst'].map((n) => ({ name: n, path: join(pub, n) })));
  const entries = await verifyZip(out);
  assert.deepEqual(entries.map((e) => e.name), ['index.json', 'lookUpTable_base_0.csv', 'books_base.jsonl.zst']);
});
