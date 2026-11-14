// Removes files left over from earlier mode names before upload.
// Usage: node scripts/clean-stale.mjs [mathRoot]
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'math';
const stale = ['buy_3_scatter', 'buy_4_scatter', 'mystery_buy'];

for (const dir of ['publish_files', 'configs']) {
  const full = join(root, dir);
  for (const f of readdirSync(full)) {
    if (stale.some((s) => f.includes(s))) {
      rmSync(join(full, f));
      console.log('removed', join(dir, f));
    }
  }
}
