import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeReels, slugify, validateGameName, validateReels, validateGameConfig, REEL_PRESETS, GAME_TYPES } from '../../src/shared/game-config.ts';

test('game names', () => {
  assert.equal(validateGameName('Santa Paws'), undefined);
  assert.ok(validateGameName(''));
  assert.ok(validateGameName('   '));
  assert.ok(validateGameName('a'));
  assert.ok(validateGameName('x'.repeat(61)));
  assert.ok(validateGameName('bad:name'));
  assert.ok(validateGameName('???'));
  assert.ok(validateGameName(42));
});

test('slugify', () => {
  assert.equal(slugify('Santa Paws!'), 'santa-paws');
  assert.equal(slugify('  Crème Brûlée  Bonanza '), 'creme-brulee-bonanza');
  assert.equal(slugify('!!!'), 'game');
});

test('every preset is valid for its game type', () => {
  for (const t of GAME_TYPES) {
    for (const p of REEL_PRESETS[t.id]) assert.deepEqual(validateReels(t.id, p.reels), {}, p.id);
  }
});

test('reel validation catches bad values', () => {
  assert.ok(validateReels('ways', { kind: 'ways', reels: 9, rows: 3 }).reels);
  assert.ok(validateReels('ways', { kind: 'ways', reels: 5.5, rows: 3 }).reels);
  assert.ok(validateReels('lines', { kind: 'ways', reels: 5, rows: 3 }).reels, 'kind mismatch');
  assert.ok(validateReels('lines', { kind: 'lines', reels: 5, rows: 3, paylines: 0 }).paylines);
  assert.ok(validateReels('scatter', { kind: 'scatter', columns: 4, rows: 3, minMatch: 15 }).minMatch, 'minMatch > grid');
  assert.deepEqual(validateReels('cluster', { kind: 'cluster', columns: 7, rows: 7, minClusterSize: 5 }), {});
});

test('describeReels', () => {
  assert.equal(describeReels({ kind: 'ways', reels: 5, rows: 3 }), '5 × 3 · 243 ways');
  assert.equal(describeReels({ kind: 'lines', reels: 5, rows: 3, paylines: 1 }), '5 × 3 · 1 line');
});

test('validateGameConfig rejects junk', () => {
  assert.ok(validateGameConfig(null).length > 0);
  assert.ok(validateGameConfig({ name: 'x' }).length > 0);
});
