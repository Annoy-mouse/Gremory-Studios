// Checks src/game/soulReplay.ts (what the front end holds, and what a resumed round is rebuilt from)
// against real books: replays every round event by event and compares with what the math reports:
//   - prism_resolution.featureWinBeforePrism == banked Black totals + Blue Souls held
//   - prism_resolution.combinedPrismMultiplier == product of the Prisms held
//   - every Green's "before" values match the Blue Souls the front end holds
//   - a Black absorbs exactly the Blue Souls the front end holds
// Run from apps/soul-fall (Node 22.6+), on uncompressed books (math-sdk games/soul/library/books/*.json):
//   node --experimental-strip-types scripts/check-feature.ts <folder with books_<mode>.json>
import fs from 'node:fs';
import { featureRunningTotal, key, prismProduct } from '../src/game/soulFeature.ts';
import { emptyRound, step } from '../src/game/soulReplay.ts';

const dir = process.argv[2];
let features = 0;
let rounds = 0;
let bad = 0;
const fail = (msg: string) => {
	if (bad++ < 10) console.log('MISMATCH', msg);
};

for (const f of fs.readdirSync(dir).filter((x: string) => x.endsWith('.json'))) {
	for (const book of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) {
		rounds++;
		const s = emptyRound();
		for (const e of book.events) {
			// checks against the state BEFORE the event
			if (e.type === 'freegame_trigger') features++;
			else if (e.type === 'soul' && e.orb === 'GREEN') {
				for (const a of e.affectedSouls) {
					const held = s.souls[key(a.position[0], a.position[1])];
					if (!held || held.orb !== 'BLUE' || held.value !== a.before)
						fail(`${f} #${book.id}: green target ${a.position} holds ${JSON.stringify(held)}, math says before=${a.before}`);
				}
			} else if (e.type === 'soul' && e.orb === 'BLACK') {
				const blues = Object.values(s.souls).filter((x) => x.orb === 'BLUE');
				const sum = blues.reduce((t, x) => t + (x.value ?? 0), 0);
				if (Math.abs(sum - e.collected) > 1)
					fail(`${f} #${book.id}: black collects ${e.collected}, front end holds ${sum}`);
				if (blues.length !== e.reopened.length)
					fail(`${f} #${book.id}: black frees ${e.reopened.length} cells, front end has ${blues.length} blues`);
			} else if (e.type === 'prism_resolution') {
				const total = featureRunningTotal(s.souls, s.banked);
				// amounts are rounded to 2 decimals of x bet (1 unit of x100) per step: allow a few units
				if (Math.abs(total - e.featureWinBeforePrism) > 3)
					fail(`${f} #${book.id}: total ${total} vs math ${e.featureWinBeforePrism}`);
				if (prismProduct(s.souls) !== e.combinedPrismMultiplier)
					fail(`${f} #${book.id}: prisms ${prismProduct(s.souls)} vs math ${e.combinedPrismMultiplier}`);
			} else if (e.type === 'cascade') {
				// the open cells after this round's unlocks must be exactly the cascade board's non-empty cells
				const diff = e.board.some((row: (string | null)[], r: number) =>
					row.some((sym, c) => (sym !== null) !== s.mask[c][r]),
				);
				if (diff) fail(`${f} #${book.id}: open cells differ from the cascade board`);
			} else if (e.type === 'soul' && e.position) {
				// a soul only lands on a free open cell (a Black Soul sits on a cell it just freed)
				const [r, c] = e.position;
				if (!s.mask[c][r]) fail(`${f} #${book.id}: ${e.orb} soul lands on locked cell ${e.position}`);
			}
			step(s, e);
		}
		if (s.total !== undefined && s.total !== book.payoutMultiplier)
			fail(`${f} #${book.id}: replayed total ${s.total} vs payout ${book.payoutMultiplier}`);
		if (s.featureActive) fail(`${f} #${book.id}: round ends with a feature still running`);
	}
}
console.log(`${rounds} rounds and ${features} features replayed, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
