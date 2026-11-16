// Checks src/game/soulFeature.ts against real books: replays every feature's soul events the way the
// front end does, and compares with what the math reports:
//   - prism_resolution.featureWinBeforePrism == banked Black totals + Blue Souls held
//   - prism_resolution.combinedPrismMultiplier == product of the Prisms held
//   - every Green's "before" values match the Blue Souls the front end holds
//   - a Black absorbs exactly the Blue Souls the front end holds
// Run from apps/soul-collector (Node 22.6+), on uncompressed books (math-sdk games/soul/library/books/*.json):
//   node --experimental-strip-types scripts/check-feature.ts <folder with books_<mode>.json>
import fs from 'node:fs';
import { featureRunningTotal, key, prismProduct, type HeldSoul } from '../src/game/soulFeature.ts';

const dir = process.argv[2];
let features = 0;
let bad = 0;
const fail = (msg: string) => {
	if (bad++ < 10) console.log('MISMATCH', msg);
};

for (const f of fs.readdirSync(dir).filter((x: string) => x.endsWith('.json'))) {
	for (const book of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) {
		let souls: Record<string, HeldSoul> = {};
		let banked = 0;
		for (const e of book.events) {
			if (e.type === 'freegame_trigger') {
				features++;
				souls = {};
				banked = 0;
			} else if (e.type === 'scatterLanding' && e.context === 'feature') {
				for (const [r, c] of e.positions) souls[key(r, c)] = { orb: 'SCATTER' };
			} else if (e.type === 'soul') {
				const k = e.position ? key(e.position[0], e.position[1]) : null;
				if (e.orb === 'BLUE') souls[k!] = { orb: 'BLUE', value: e.value };
				else if (e.orb === 'PURPLE') souls[k!] = { orb: 'PURPLE', spins: e.addedSpins };
				else if (e.orb === 'GOLDEN') souls[k!] = { orb: 'GOLDEN', opened: e.opened };
				else if (e.orb === 'PRISM') souls[k!] = { orb: 'PRISM', mult: e.multiplier };
				else if (e.orb === 'GREEN') {
					for (const a of e.affectedSouls) {
						const s = souls[key(a.position[0], a.position[1])];
						if (!s || s.orb !== 'BLUE' || s.value !== a.before)
							fail(
								`${f} #${book.id}: green target ${a.position} holds ${JSON.stringify(s)}, math says before=${a.before}`,
							);
						else s.value = a.after;
					}
					if (k) souls[k] = { orb: 'GREEN', mult: e.multiplier };
				} else if (e.orb === 'BLACK') {
					const blues = Object.entries(souls).filter(([, s]) => s.orb === 'BLUE');
					const sum = blues.reduce((t, [, s]) => t + (s.value ?? 0), 0);
					if (Math.abs(sum - e.collected) > 1)
						fail(`${f} #${book.id}: black collects ${e.collected}, front end holds ${sum}`);
					if (blues.length !== e.reopened.length)
						fail(
							`${f} #${book.id}: black frees ${e.reopened.length} cells, front end has ${blues.length} blues`,
						);
					for (const [k2] of blues) delete souls[k2];
					banked += e.collected;
					if (k) souls[k] = { orb: 'BLACK', stored: e.storedValue };
				}
			} else if (e.type === 'prism_resolution') {
				const total = featureRunningTotal(souls, banked);
				// amounts are rounded to 2 decimals of x bet (1 unit of x100) per step: allow a few units
				if (Math.abs(total - e.featureWinBeforePrism) > 3)
					fail(`${f} #${book.id}: total ${total} vs math ${e.featureWinBeforePrism}`);
				if (prismProduct(souls) !== e.combinedPrismMultiplier)
					fail(
						`${f} #${book.id}: prisms ${prismProduct(souls)} vs math ${e.combinedPrismMultiplier}`,
					);
			}
		}
	}
}
console.log(`${features} features replayed, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
