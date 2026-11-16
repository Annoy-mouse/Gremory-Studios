import { readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { CheckLevel, ModeValidation, ValidationCheck } from '../../shared/math.ts';
import { readBookLines, readIndex, readLut } from './analytics.ts';
import { sha256File } from './files.ts';

/**
 * Studio's own structural validation of a publish folder. Streams every file
 * (nothing is loaded whole), so it works for very large books. The SDK's own
 * verification (gs_validate.py) runs separately and both results are shown.
 */

const U64_MAX = (1n << 64n) - 1n;

interface ModeConfig {
  name: string;
  maxWin?: number;
  booksFile?: { file: string; sha256: string };
  tables?: { file: string; sha256: string }[];
}

export interface NodeValidation {
  checks: ValidationCheck[];
  modes: ModeValidation[];
  files: { name: string; bytes: number; sha256: string }[];
}

export async function validatePublishFolder(publishDir: string, libraryDir: string): Promise<NodeValidation> {
  const checks: ValidationCheck[] = [];
  const add = (id: string, label: string, level: CheckLevel, detail: string, mode?: string) => checks.push({ id, label, level, detail, mode });
  const modes: ModeValidation[] = [];
  const files: NodeValidation['files'] = [];

  // ---- index.json
  let index: Awaited<ReturnType<typeof readIndex>>;
  try {
    const raw = JSON.parse(await readFile(join(publishDir, 'index.json'), 'utf8')) as { modes?: unknown };
    if (!Array.isArray(raw.modes) || raw.modes.length === 0) throw new Error('"modes" must be a non-empty list');
    index = await readIndex(publishDir);
    add('index', 'index.json', 'pass', `${index.length} mode(s): ${index.map((m) => m.name).join(', ')}`);
  } catch (err) {
    add('index', 'index.json', 'fail', `Missing or invalid: ${(err as Error).message}`);
    return { checks, modes, files };
  }

  // SDK-generated backend config (records max win and file hashes per mode).
  let beConfig: { bookShelfConfig?: ModeConfig[] } = {};
  try {
    beConfig = JSON.parse(await readFile(join(libraryDir, 'configs', 'config.json'), 'utf8'));
  } catch {
    add('config', 'Backend config', 'warning', 'configs/config.json not found, so win caps and recorded file hashes cannot be cross-checked.');
  }

  const names = new Set<string>();
  for (const m of index) {
    const label = `Mode “${m.name}”`;
    if (typeof m.name !== 'string' || !m.name || names.has(m.name)) {
      add(`mode-name-${m.name}`, label, 'fail', 'Mode names must be unique, non-empty strings.', m.name);
      continue;
    }
    names.add(m.name);
    const cost = Number(m.cost);
    if (!Number.isFinite(cost) || cost <= 0) add(`cost-${m.name}`, `${label} cost`, 'fail', `Invalid cost ${String(m.cost)}.`, m.name);
    else add(`cost-${m.name}`, `${label} cost`, 'pass', `${cost}× base bet`, m.name);

    const expectedEvents = `books_${m.name}.jsonl.zst`;
    const expectedWeights = `lookUpTable_${m.name}_0.csv`;
    for (const [kind, file, expected] of [
      ['events', m.events, expectedEvents],
      ['weights', m.weights, expectedWeights],
    ] as const) {
      if (typeof file !== 'string' || basename(file) !== file) {
        add(`${kind}-name-${m.name}`, `${label} ${kind} file`, 'fail', `Invalid file reference ${String(file)}.`, m.name);
      } else if (file !== expected) {
        add(`${kind}-name-${m.name}`, `${label} ${kind} file`, 'warning', `Named ${file}; the SDK normally writes ${expected}.`, m.name);
      }
    }

    const lutPath = join(publishDir, String(m.weights));
    const bookPath = join(publishDir, String(m.events));
    const lutOk = await stat(lutPath).then((s) => s.isFile()).catch(() => false);
    const bookOk = await stat(bookPath).then((s) => s.isFile()).catch(() => false);
    if (!lutOk) add(`lut-exists-${m.name}`, `${label} lookup table`, 'fail', `${m.weights} is missing.`, m.name);
    if (!bookOk) add(`book-exists-${m.name}`, `${label} books`, 'fail', `${m.events} is missing.`, m.name);
    if (!lutOk || !bookOk) continue;

    // ---- lookup table
    const payouts = new Map<number, number>();
    let total = 0n;
    let maxPayout = 0;
    let wSum = 0;
    let wxSum = 0;
    let lutProblems = 0;
    let firstProblem = '';
    let line = 0;
    const note = (msg: string) => {
      lutProblems++;
      if (!firstProblem) firstProblem = msg;
    };
    try {
      for await (const row of readLut(lutPath)) {
        line++;
        if (!Number.isInteger(row.id) || row.id < 0) note(`line ${line}: invalid id`);
        if (payouts.has(row.id)) note(`line ${line}: duplicate id ${row.id}`);
        if (row.weight < 0n || row.weight > U64_MAX) note(`line ${line}: weight out of uint64 range`);
        if (!Number.isInteger(row.payout) || row.payout < 0) note(`line ${line}: payout must be a non-negative integer`);
        else if (row.payout > 0 && (row.payout < 10 || row.payout % 10 !== 0)) note(`line ${line}: payout ${row.payout} must be 0 or a multiple of 10 (min 10)`);
        payouts.set(row.id, row.payout);
        total += row.weight;
        const w = Number(row.weight);
        wSum += w;
        wxSum += (w * row.payout) / 100;
        if (row.weight > 0n && row.payout > maxPayout) maxPayout = row.payout;
      }
    } catch (err) {
      note(`could not parse: ${(err as Error).message}`);
    }
    if (lutProblems) add(`lut-format-${m.name}`, `${label} lookup table`, 'fail', `${lutProblems} problem(s), first: ${firstProblem}`, m.name);
    else add(`lut-format-${m.name}`, `${label} lookup table`, 'pass', `${payouts.size.toLocaleString('en-GB')} rows, integer ids, weights and payouts`, m.name);
    if (total <= 0n) add(`weight-${m.name}`, `${label} total weight`, 'fail', 'Total weight must be greater than zero.', m.name);
    else if (total > U64_MAX) add(`weight-${m.name}`, `${label} total weight`, 'fail', 'Total weight exceeds uint64.', m.name);
    else add(`weight-${m.name}`, `${label} total weight`, 'pass', total.toString(), m.name);

    // ---- books (streamed)
    const seen = new Set<number>();
    const typeCounts = new Map<string, { n: number; w: number }>();
    const weightsById = new Map<number, number>();
    for await (const row of readLut(lutPath)) weightsById.set(row.id, Number(row.weight));
    let bookProblems = 0;
    let firstBookProblem = '';
    let mismatches = 0;
    let firstMismatch = '';
    let records = 0;
    const bookNote = (msg: string) => {
      bookProblems++;
      if (!firstBookProblem) firstBookProblem = msg;
    };
    let truncated = false;
    try {
      for await (const l of readBookLines(bookPath)) {
        records++;
        let rec: { id?: unknown; payoutMultiplier?: unknown; events?: unknown };
        try {
          rec = JSON.parse(l);
        } catch {
          bookNote(`record ${records}: not valid JSON`);
          continue;
        }
        if (typeof rec.id !== 'number' || typeof rec.payoutMultiplier !== 'number' || !Array.isArray(rec.events)) {
          bookNote(`record ${records}: needs numeric "id", numeric "payoutMultiplier" and an "events" list`);
          continue;
        }
        if (seen.has(rec.id)) bookNote(`duplicate id ${rec.id}`);
        seen.add(rec.id);
        const lp = payouts.get(rec.id);
        if (lp === undefined) {
          mismatches++;
          if (!firstMismatch) firstMismatch = `id ${rec.id} is in the books but not the lookup table`;
        } else if (lp !== rec.payoutMultiplier) {
          mismatches++;
          if (!firstMismatch) firstMismatch = `id ${rec.id}: books ${rec.payoutMultiplier} vs lookup table ${lp}`;
        }
        const types = new Set<string>();
        for (const ev of rec.events as { type?: unknown }[]) {
          if (!ev || typeof ev !== 'object' || typeof ev.type !== 'string') {
            bookNote(`id ${rec.id}: every event needs a "type"`);
            break;
          }
          types.add(ev.type);
        }
        const w = weightsById.get(rec.id) ?? 0;
        for (const t of types) {
          const c = typeCounts.get(t) ?? { n: 0, w: 0 };
          c.n++;
          c.w += w;
          typeCounts.set(t, c);
        }
      }
    } catch (err) {
      truncated = true;
      bookNote(`the compressed file could not be read to the end (${(err as Error).message}). It may be truncated or corrupt.`);
    }
    if (!truncated && records !== payouts.size) {
      bookNote(`the books contain ${records.toLocaleString('en-GB')} records but the lookup table has ${payouts.size.toLocaleString('en-GB')}. The books may be truncated or incomplete.`);
    }
    if (bookProblems) add(`books-format-${m.name}`, `${label} books`, 'fail', `${bookProblems} problem(s), first: ${firstBookProblem}`, m.name);
    else add(`books-format-${m.name}`, `${label} books`, 'pass', `${records.toLocaleString('en-GB')} records decompressed and parsed`, m.name);
    const missingInBooks = [...payouts.keys()].filter((id) => !seen.has(id)).length;
    if (mismatches || missingInBooks)
      add(
        `match-${m.name}`,
        `${label} books ↔ lookup table`,
        'fail',
        `${mismatches} payout/id mismatch(es)${firstMismatch ? ` (first: ${firstMismatch})` : ''}; ${missingInBooks} lookup id(s) missing from the books.`,
        m.name,
      );
    else if (!truncated) add(`match-${m.name}`, `${label} books ↔ lookup table`, 'pass', 'Every id and payout multiplier matches', m.name);

    // ---- win cap and recorded hashes
    const cfg = beConfig.bookShelfConfig?.find((b) => b.name === m.name);
    const wincap = cfg?.maxWin ?? null;
    if (wincap !== null) {
      if (maxPayout / 100 > wincap + 1e-9) add(`wincap-${m.name}`, `${label} win cap`, 'fail', `Top win ${maxPayout / 100}× exceeds the configured cap of ${wincap}×.`, m.name);
      else add(`wincap-${m.name}`, `${label} win cap`, 'pass', `Top win ${(maxPayout / 100).toLocaleString('en-GB')}× within cap ${wincap.toLocaleString('en-GB')}×`, m.name);
    }
    if (cfg) {
      const recorded: [string, string | undefined][] = [
        [String(m.events), cfg.booksFile?.file === m.events ? cfg.booksFile.sha256 : undefined],
        [String(m.weights), cfg.tables?.find((t) => t.file === m.weights)?.sha256],
      ];
      for (const [file, sha] of recorded) {
        if (!sha) continue;
        const actual = await sha256File(join(publishDir, file));
        if (actual !== sha) add(`hash-${file}`, `${file} hash`, 'fail', 'Does not match the hash the SDK recorded in config.json. The file changed after generation.', m.name);
        else add(`hash-${file}`, `${file} hash`, 'pass', 'Matches the hash recorded by the SDK', m.name);
      }
    }

    modes.push({
      name: m.name,
      cost: Number(m.cost),
      events: String(m.events),
      weights: String(m.weights),
      outcomes: payouts.size,
      totalWeight: total.toString(),
      rtp: wSum > 0 ? wxSum / wSum / Number(m.cost) : null,
      maxWinX: maxPayout / 100,
      wincapX: wincap,
      eventTypes: [...typeCounts.entries()]
        .map(([type, c]) => ({ type, outcomes: c.n, probability: wSum > 0 ? c.w / wSum : 0 }))
        .sort((a, b) => b.probability - a.probability),
      sdk: null,
    });
  }

  if (index.length && !index.some((m) => Number(m.cost) === 1)) add('base-mode', 'Base game mode', 'fail', 'One mode must cost 1× (the base game).');

  // Inventory of everything in the payload with hashes (for the manifest).
  for (const m of index) {
    for (const f of [String(m.events), String(m.weights)]) {
      const p = join(publishDir, f);
      const s = await stat(p).catch(() => null);
      if (s) files.push({ name: f, bytes: s.size, sha256: await sha256File(p) });
    }
  }
  const idx = join(publishDir, 'index.json');
  files.unshift({ name: 'index.json', bytes: (await stat(idx)).size, sha256: await sha256File(idx) });
  return { checks, modes, files };
}
