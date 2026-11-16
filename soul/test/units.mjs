#!/usr/bin/env node
// Tests for lib/units.mjs (how values are typed and shown: RTP as a percent, multipliers as "x") and
// for the validator's messages using that format. node soul/test/units.mjs (run.mjs runs it too).
// Validation runs on unsaved data (resolveGame with { data }), so no file is written.
import {
	formatMultiplier,
	formatPercent,
	inheritedPlaceholder,
	multiplierInput,
	parseMultiplier,
	parsePercent,
	percentInput,
	unitOf,
} from '../lib/units.mjs';
import { resolveGame } from '../lib/load.mjs';
import { validate } from '../schema/validate.mjs';

let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};
const same = (got, want, label) => ok(Object.is(got, want), label, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

console.log('\n# Units: RTP typed and shown as a percent, stored as a fraction');
same(parsePercent('96.4'), 0.964, '"96.4" → 0.964');
same(parsePercent('96.4%'), 0.964, '"96.4%" → 0.964');
same(parsePercent(' 96.4 % '), 0.964, '" 96.4 % " → 0.964 (spaces)');
same(parsePercent('96.7'), 0.967, '"96.7" → 0.967 (no float noise: not 0.9670000000000001)');
same(parsePercent('96.123'), 0.96123, '"96.123" → 0.96123');
same(parsePercent('0.964'), 0.964, 'a fraction typed by habit: "0.964" → 0.964 (96.4%), not 0.964%');
same(parsePercent('1'), 1, '"1" is taken as a fraction: 100%');
same(parsePercent('100'), 1, '"100" → 1');
same(parsePercent('150'), 1.5, '"150" → 1.5 (left for the validator to reject)');
same(parsePercent(''), undefined, 'empty → undefined (inherit)');
same(parsePercent('   '), undefined, 'blank → undefined (inherit)');
same(parsePercent('abc'), 'abc', 'not a number: kept as typed, so the validator reports it');
same(percentInput(0.964), '96.4', '0.964 shows as "96.4" in the box');
same(percentInput(0.96), '96.0', '0.96 shows as "96.0" (always one decimal)');
same(percentInput(0.96700012), '96.7', '0.96700012 shows as "96.7" (at most four decimals)');
same(percentInput(undefined), '', 'nothing stored → empty box');
same(formatPercent(0.964), '96.4%', 'formatPercent(0.964) = "96.4%"');
same(formatPercent('x'), '"x"', 'formatPercent of a non-number shows it as JSON');
for (const typed of ['96.4', '96.0', '96.7', '95.55', '50.0', '100.0']) same(percentInput(parsePercent(typed)), typed, `"${typed}" survives typed → stored → shown`);

console.log('\n# Units: multipliers typed and shown with "x"');
same(parseMultiplier('30'), 30, '"30" → 30');
same(parseMultiplier('30x'), 30, '"30x" → 30');
same(parseMultiplier('30 X'), 30, '"30 X" → 30');
same(parseMultiplier('30×'), 30, '"30×" → 30');
same(parseMultiplier('0.5'), 0.5, '"0.5" → 0.5');
same(parseMultiplier(''), undefined, 'empty → undefined (inherit)');
same(parseMultiplier('lots'), 'lots', 'not a number: kept as typed');
same(multiplierInput(91500), '91500', '91500 shows as "91500" in the box (the "x" is its label)');
same(formatMultiplier(30), '30x', 'formatMultiplier(30) = "30x"');
same(formatMultiplier(0.5), '0.5x', 'formatMultiplier(0.5) = "0.5x"');
same(formatMultiplier(null), 'null', 'formatMultiplier of a non-number shows it as JSON');

console.log('\n# Units: placeholders and which paths have a unit');
same(inheritedPlaceholder('percent', 0.96), '96.0% (inherited)', 'inherited RTP placeholder: "96.0% (inherited)"');
same(inheritedPlaceholder('multiplier', 91500), '91500x (inherited)', 'inherited multiplier placeholder: "91500x (inherited)"');
same(inheritedPlaceholder('plain', 'gremory_studios'), 'gremory_studios (inherited)', 'inherited text placeholder');
same(inheritedPlaceholder('percent', undefined), '', 'nothing inherited → no placeholder');
same(unitOf('rtp'), 'percent', 'rtp is a percent');
same(unitOf('betModes.bonus_super.rtp'), 'percent', 'a mode rtp is a percent');
same(unitOf('wincap'), 'multiplier', 'wincap is a multiplier');
same(unitOf('betModes.base.cost'), 'multiplier', 'cost is a multiplier');
same(unitOf('betModes.base.max_win'), 'multiplier', 'max_win is a multiplier');
same(unitOf('paytable.H1.8-10'), 'multiplier', 'a pay is a multiplier');
same(unitOf('numReels'), null, 'numReels has no unit');

console.log('\n# Validator messages show values in the same format');
const findings = (game) => {
	const r = validate(resolveGame('units-test', { data: { extends: 'ways', gameName: 'T', gameID: 'units_test', ...game } }));
	return [...r.errors, ...r.warnings];
};
const msg = (list, code) => list.find((f) => f.code === code)?.message || '';
{
	let f = findings({ rtp: 0.95, betModes: { base: { rtp: 0.95 } } });
	ok(/declared rtp 95\.0% is outside Stake's 96\.0%–96\.7% band/.test(msg(f, 'E_RTP_BAND')), 'game RTP band: "95.0% … 96.0%–96.7%"', msg(f, 'E_RTP_BAND'));
	ok(/declared rtp 95\.0%/.test(msg(f, 'E_BETMODE_RTP_BAND')), 'mode RTP band: "95.0%"', msg(f, 'E_BETMODE_RTP_BAND'));
	ok(!/0\.95|0\.96/.test(msg(f, 'E_RTP_BAND') + msg(f, 'E_BETMODE_RTP_BAND')), 'no fractions left in the RTP messages');
	f = findings({ rtp: 1.5 });
	ok(/rtp 150\.0% must be above 0% and at most 100%/.test(msg(f, 'E_RANGE')), 'game RTP out of range: "150.0%"', msg(f, 'E_RANGE'));
	// templates give only the base mode, so each test defines the bonus mode it needs
	const bonus = (extra) => ({ bonus: { cost: 100, feature: false, buyBonus: true, ...extra } });
	f = findings({ betModes: bonus({ rtp: 1.2 }) });
	ok(/rtp 120\.0%/.test(msg(f, 'E_BETMODE_RTP')), 'mode RTP out of range: "120.0%"', msg(f, 'E_BETMODE_RTP'));
	f = findings({ rtp: 0.96, betModes: bonus({ rtp: 0.967 }) });
	ok(/bonus rtp 96\.7% is 0\.70 points from the base game's 96\.0%; every mode must be within 0\.5 points/.test(msg(f, 'E_BETMODE_RTP_SPREAD')), 'RTP spread: "96.7% … 96.0% … 0.5 points"', msg(f, 'E_BETMODE_RTP_SPREAD'));
	f = findings({ betModes: bonus({ cost: 0.5 }) });
	ok(/cost 0\.5x must be at least 1x/.test(msg(f, 'E_BETMODE_COST')), 'cost below 1: "0.5x … 1x"', msg(f, 'E_BETMODE_COST'));
	f = findings({ wincap: 5000, betModes: bonus({ max_win: 6000 }) });
	ok(/max_win 6000x is above the game's wincap 5000x/.test(msg(f, 'W_BETMODE_MAXWIN')), 'max_win above wincap: "6000x … 5000x"', msg(f, 'W_BETMODE_MAXWIN'));
	f = findings({ wincap: -3 });
	ok(/wincap -3x must be a positive multiplier/.test(msg(f, 'E_RANGE')), 'bad wincap: "-3x"', msg(f, 'E_RANGE'));
	f = findings({ paytable: { H1: { 3: -1, 4: 1, 5: 2 } } });
	ok(/pay -1x must be a multiplier of at least 0x/.test(msg(f, 'E_TYPE')), 'bad pay: "-1x … 0x"', msg(f, 'E_TYPE'));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
