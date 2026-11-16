import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import type { EventFrequency, ModeResult, OutcomeRecord, PayoutBand, RawStats, WeightedStats } from '../../shared/math.ts';

/**
 * Statistics calculated by Studio directly from the SDK's output files.
 *
 * Definitions (matching utils/analysis/distribution_functions.py in the SDK):
 *  - payout multiplier P is stored in the lookup table in cents of the base bet (P/100 = win in base bets)
 *  - RTP = Σ wᵢ·Pᵢ/100 / Σ wᵢ / cost
 *  - hit frequency = Σ wᵢ[Pᵢ > 0] / Σ wᵢ
 *  - standard deviation = √Var(P/100) / cost   (the SDK's "std")
 */

export interface LutRow {
  id: number;
  weight: bigint;
  payout: number;
}

export async function* readLut(path: string): AsyncGenerator<LutRow> {
  const rl = createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    const [id, w, p] = line.split(',');
    yield { id: Number(id), weight: BigInt(w.trim()), payout: Number(p) };
  }
}

const BAND_EDGES = [0, 1, 2, 5, 10, 20, 50, 100, 500, 1000, 5000];

function bandLabel(lo: number, hi: number | null): string {
  if (hi === null) return `${lo.toLocaleString('en-GB')}× +`;
  return `${lo.toLocaleString('en-GB')}–${hi.toLocaleString('en-GB')}×`;
}

/** Weighted statistics for one mode. Optionally joins the segmented table for criteria and base/free split. */
export async function weightedStats(lutPath: string, cost: number, segmentedPath?: string): Promise<WeightedStats> {
  const weights = new Map<number, number>();
  let total = 0n;
  let sumW = 0;
  let sumWX = 0;
  let sumWX2 = 0;
  let hitW = 0;
  let maxX = 0;
  let minNonZero: number | null = null;
  let outcomes = 0;
  // Bands in multiples of the mode cost; band 0 = no win.
  const bandW = new Array(BAND_EDGES.length + 1).fill(0);
  const bandWX = new Array(BAND_EDGES.length + 1).fill(0);
  const bandN = new Array(BAND_EDGES.length + 1).fill(0);

  for await (const row of readLut(lutPath)) {
    outcomes++;
    total += row.weight;
    const w = Number(row.weight);
    const x = row.payout / 100;
    weights.set(row.id, w);
    sumW += w;
    sumWX += w * x;
    sumWX2 += w * x * x;
    if (w > 0) {
      if (x > maxX) maxX = x;
      if (x > 0 && (minNonZero === null || x < minNonZero)) minNonZero = x;
    }
    if (x > 0) hitW += w;
    const rel = x / cost;
    let b = 0;
    if (x > 0) {
      b = BAND_EDGES.length;
      for (let i = 1; i < BAND_EDGES.length; i++) {
        if (rel < BAND_EDGES[i]) {
          b = i;
          break;
        }
      }
    }
    bandW[b] += w;
    bandWX[b] += w * x;
    bandN[b]++;
  }
  if (sumW <= 0) throw new Error(`Total weight is zero in ${lutPath}`);

  const mean = sumWX / sumW;
  const variance = Math.max(0, sumWX2 / sumW - mean * mean);
  const bands: PayoutBand[] = [];
  for (let b = 0; b <= BAND_EDGES.length; b++) {
    const lo = b === 0 ? 0 : BAND_EDGES[b - 1];
    const hi = b === 0 ? 0 : b < BAND_EDGES.length ? BAND_EDGES[b] : null;
    bands.push({
      label: b === 0 ? 'No win' : b === 1 ? `Under 1×` : bandLabel(lo, hi),
      minX: lo,
      maxX: hi,
      probability: bandW[b] / sumW,
      rtpContribution: bandWX[b] / sumW / cost,
      count: bandN[b],
    });
  }

  let criteria: WeightedStats['criteria'] = [];
  let gametypeRtp: WeightedStats['gametypeRtp'] = null;
  if (segmentedPath) {
    try {
      const byCriteria = new Map<string, { w: number; wx: number }>();
      let base = 0;
      let free = 0;
      const rl = createInterface({ input: createReadStream(segmentedPath, 'utf8'), crlfDelay: Infinity });
      for await (const line of rl) {
        if (!line.trim()) continue;
        const [idS, crit, b, f] = line.split(',');
        const w = weights.get(Number(idS)) ?? 0;
        const bw = Number(b);
        const fw = Number(f);
        base += w * bw;
        free += w * fw;
        const c = byCriteria.get(crit) ?? { w: 0, wx: 0 };
        c.w += w;
        c.wx += w * (bw + fw);
        byCriteria.set(crit, c);
      }
      criteria = [...byCriteria.entries()]
        .map(([name, v]) => ({ name, probability: v.w / sumW, rtp: v.wx / sumW / cost }))
        .sort((a, b) => b.probability - a.probability);
      gametypeRtp = { basegame: base / sumW / cost, freegame: free / sumW / cost };
    } catch {
      /* segmented table is optional */
    }
  }

  return {
    outcomes,
    totalWeight: total.toString(),
    rtp: mean / cost,
    averageWinX: mean,
    hitFrequency: hitW / sumW,
    stdDev: Math.sqrt(variance) / cost,
    variance,
    maxWinX: maxX,
    minNonZeroWinX: minNonZero,
    bands,
    criteria,
    gametypeRtp,
  };
}

/** Unweighted average over the raw simulated lookup table (before optimisation). */
export async function rawStats(lutPath: string, cost: number): Promise<RawStats> {
  let n = 0;
  let sum = 0;
  let hits = 0;
  let max = 0;
  for await (const row of readLut(lutPath)) {
    n++;
    const x = row.payout / 100;
    sum += x;
    if (x > 0) hits++;
    if (x > max) max = x;
  }
  return { outcomes: n, averageWinX: n ? sum / n : 0, rtp: n ? sum / n / cost : 0, hitFrequency: n ? hits / n : 0, maxWinX: max };
}

interface IndexMode {
  name: string;
  cost: number;
  events: string;
  weights: string;
}

export async function readIndex(publishDir: string): Promise<IndexMode[]> {
  const idx = JSON.parse(await readFile(join(publishDir, 'index.json'), 'utf8')) as { modes?: IndexMode[] };
  return Array.isArray(idx.modes) ? idx.modes : [];
}

async function exists(p: string): Promise<boolean> {
  return stat(p).then(
    () => true,
    () => false,
  );
}

/**
 * Streams a mode's books and measures, with the published weights, how often
 * each event type occurs and how often a feature is triggered.
 */
export async function eventFrequencies(
  booksPath: string,
  lutPath: string,
): Promise<{ events: EventFrequency[]; bonus: { probability: number; eventTypes: string[] } | null }> {
  const weights = new Map<number, number>();
  let total = 0;
  for await (const r of readLut(lutPath)) {
    const w = Number(r.weight);
    weights.set(r.id, w);
    total += w;
  }
  const counts = new Map<string, { n: number; w: number }>();
  let bonusW = 0;
  const triggerTypes = new Set<string>();
  for await (const line of readBookLines(booksPath)) {
    const rec = JSON.parse(line) as { id: number; events?: { type?: string }[] };
    const w = weights.get(rec.id) ?? 0;
    const types = new Set((rec.events ?? []).map((e) => String(e.type ?? '?')));
    let triggered = false;
    for (const t of types) {
      const c = counts.get(t) ?? { n: 0, w: 0 };
      c.n++;
      c.w += w;
      counts.set(t, c);
      if (/Trigger$/.test(t)) {
        triggered = true;
        triggerTypes.add(t);
      }
    }
    if (triggered) bonusW += w;
  }
  const events = [...counts.entries()]
    .map(([type, c]) => ({ type, outcomes: c.n, probability: total > 0 ? c.w / total : 0 }))
    .sort((a, b) => b.probability - a.probability);
  return { events, bonus: triggerTypes.size ? { probability: total > 0 ? bonusW / total : 0, eventTypes: [...triggerTypes] } : null };
}

/** Collect per-mode results for a finished run's library folder. */
export async function collectResults(libraryDir: string): Promise<ModeResult[]> {
  const publishDir = join(libraryDir, 'publish_files');
  let modes: IndexMode[] = [];
  if (await exists(join(publishDir, 'index.json'))) modes = await readIndex(publishDir);
  let sdkStats: Record<string, Record<string, number | string>> = {};
  try {
    sdkStats = JSON.parse(await readFile(join(libraryDir, 'stats_summary.json'), 'utf8'));
  } catch {
    /* only written when format checks ran */
  }
  const out: ModeResult[] = [];
  for (const m of modes) {
    const lut = join(publishDir, m.weights);
    const seg = join(libraryDir, 'lookup_tables', `lookUpTableSegmented_${m.name}.csv`);
    const rawLut = join(libraryDir, 'lookup_tables', `lookUpTable_${m.name}.csv`);
    const books = join(publishDir, m.events);
    let ev: Awaited<ReturnType<typeof eventFrequencies>> | null = null;
    if ((await exists(lut)) && (await exists(books))) {
      try {
        ev = await eventFrequencies(books, lut);
      } catch {
        ev = null; // reported by validation; results still show the lookup-table statistics
      }
    }
    out.push({
      name: m.name,
      cost: Number(m.cost),
      sdk: sdkStats[m.name] ?? null,
      weighted: (await exists(lut)) ? await weightedStats(lut, Number(m.cost), (await exists(seg)) ? seg : undefined) : null,
      raw: (await exists(rawLut)) ? await rawStats(rawLut, Number(m.cost)) : null,
      events: ev?.events ?? null,
      bonus: ev?.bonus ?? null,
    });
  }
  return out;
}

// ---------------------------------------------------------------- books

/** Stream the JSON lines of a .jsonl.zst book file. Throws if the stream is truncated or corrupt. */
export async function* readBookLines(path: string): AsyncGenerator<string> {
  const input = createReadStream(path).pipe(createZstdDecompress());
  const rl = createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) yield line;
}

const ID_PREFIX = /^\{\s*"id"\s*:\s*(\d+)/;

/** Find one outcome in a mode's book without loading the whole file. */
export async function findOutcome(publishDir: string, mode: string, id: number): Promise<OutcomeRecord | null> {
  const m = (await readIndex(publishDir)).find((x) => x.name === mode);
  if (!m) return null;
  let line: string | null = null;
  for await (const l of readBookLines(join(publishDir, m.events))) {
    const pm = ID_PREFIX.exec(l);
    const lid = pm ? Number(pm[1]) : (JSON.parse(l) as { id: number }).id;
    if (lid === id) {
      line = l;
      break;
    }
  }
  if (!line) return null;
  const rec = JSON.parse(line) as {
    id: number;
    payoutMultiplier: number;
    events: { type?: string }[];
    criteria?: string;
    baseGameWins?: number;
    freeGameWins?: number;
  };
  let weight: bigint | null = null;
  let total = 0n;
  for await (const row of readLut(join(publishDir, m.weights))) {
    total += row.weight;
    if (row.id === id) weight = row.weight;
  }
  return {
    id: rec.id,
    mode,
    payoutMultiplier: rec.payoutMultiplier,
    payoutX: rec.payoutMultiplier / 100,
    weight: weight?.toString() ?? null,
    probability: weight !== null && total > 0n ? Number(weight) / Number(total) : null,
    criteria: rec.criteria ?? null,
    baseGameWins: rec.baseGameWins ?? null,
    freeGameWins: rec.freeGameWins ?? null,
    events: rec.events,
    eventTypes: [...new Set(rec.events.map((e) => String(e.type ?? '?')))],
  };
}

/** Notable outcomes for quick inspection: top payouts and a few zero-payout examples. */
export async function notableOutcomes(publishDir: string, mode: string): Promise<{ id: number; payoutX: number; probability: number }[]> {
  const m = (await readIndex(publishDir)).find((x) => x.name === mode);
  if (!m) return [];
  const rows: LutRow[] = [];
  let total = 0n;
  for await (const r of readLut(join(publishDir, m.weights))) {
    total += r.weight;
    rows.push(r);
  }
  const t = Number(total) || 1;
  const nonZero = rows.filter((r) => r.weight > 0n);
  const top = [...nonZero].sort((a, b) => b.payout - a.payout).slice(0, 8);
  const zero = nonZero.filter((r) => r.payout === 0).slice(0, 2);
  const mid = nonZero.filter((r) => r.payout > 0).slice(0, 2);
  const seen = new Set<number>();
  return [...top, ...mid, ...zero]
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .map((r) => ({ id: r.id, payoutX: r.payout / 100, probability: Number(r.weight) / t }));
}
