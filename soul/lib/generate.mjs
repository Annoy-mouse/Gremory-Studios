// Turns a resolved (and validated) game definition into the engine config: the object that
// apps/<game>/src/game/config.ts exports. Field names, order and value shapes follow the math SDK's
// make_fe_config() (math-sdk/src/write_data/write_configs.py), which config.ts mirrors.
import { expandPays, rowsArray, stripsFromWeights } from './model.mjs';
import { isPlainObject } from './merge.mjs';

export function toEngine(d) {
	const engine = {
		providerName: d.providerName,
		gameName: d.gameName,
		gameID: d.gameID,
		rtp: d.rtp,
		numReels: d.numReels,
		numRows: rowsArray(d),
		betModes: {},
	};

	// pass_fe_betmode(): cost, feature, buyBonus, rtp, max_win. `description` is a frontend extra
	// (scatter sample, Santa Paws); nothing in the repo reads it.
	for (const [name, m] of Object.entries(d.betModes)) {
		engine.betModes[name] = {
			cost: m.cost,
			feature: m.feature,
			buyBonus: m.buyBonus,
			rtp: m.rtp ?? d.rtp,
			max_win: m.max_win ?? d.wincap,
			...(m.description !== undefined ? { description: m.description } : {}),
		};
	}

	if (d.paylines) engine.paylines = d.paylines;

	// make_fe_config(): every symbol gets "paytable" (a list of { count: pay }, or null when it pays
	// nothing — Symbol.paytable is None then) and "special_properties" when it has any.
	// Order matters: apps iterate config.symbols (e.g. Santa Paws' info panel lists paying symbols in
	// this order). Default: inherited symbols first, then the game's own; symbolOrder sets it explicitly.
	engine.symbols = {};
	const order = d.symbolOrder ?? Object.keys(d.symbols);
	for (const sym of order) {
		const def = d.symbols[sym];
		const pays = d.paytable[sym];
		const out = { paytable: pays ? expandPays(pays).map(([n, pay]) => ({ [String(n)]: pay })) : null };
		if (isPlainObject(def) && def.special_properties?.length) out.special_properties = [...def.special_properties];
		engine.symbols[sym] = out;
	}

	// Padding: { name } objects per strip (json_padding=True), or '' as the cascading samples use.
	engine.paddingReels = {};
	for (const [gt, v] of Object.entries(d.paddingReels)) {
		if (v === '') engine.paddingReels[gt] = '';
		else {
			const strips = Array.isArray(v) ? v : stripsFromWeights(v, d.numReels);
			engine.paddingReels[gt] = strips.map((strip) => strip.map((name) => ({ name })));
		}
	}
	return engine;
}

/** The same config in the math SDK's own config_fe_<gameID>.json shape: symbols are a list. */
export function toConfigFe(engine) {
	const { symbols, ...rest } = engine;
	const out = {};
	for (const [k, v] of Object.entries(rest)) {
		if (k === 'paddingReels') out.symbols = Object.entries(symbols).map(([s, def]) => ({ [s]: def }));
		out[k] = v;
	}
	return out;
}
