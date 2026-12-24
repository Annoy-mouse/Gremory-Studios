// Social casino wording (stake.us): with ?social=true the game must not show gambling terms anywhere: UI labels,
// buttons, rules, pop-ups, confirmations, errors. socialText() swaps every restricted phrase from Stake Engine's
// Jurisdiction requirements for its replacement, keeping the original's capitals (BET -> PLAY, Bet -> Play).
// socialize (a Svelte action) keeps a whole DOM subtree in social wording as it renders and updates, so every panel,
// and any text a game hands the HUD (rules, bonus cards), is covered without a second copy of each string.

/** restricted phrase -> replacement, longest phrases first (so "total bet" wins over "bet") */
const PHRASES: [string, string][] = [
	['place your bets', 'come and play'],
	['be awarded to player’s accounts', 'appear in player’s accounts'],
	["be awarded to player's accounts", "appear in player's accounts"],
	['at the cost of', 'for'],
	['bonus buys', 'bonuses'],
	['bonus buy', 'bonus'],
	['buy bonus', 'get bonus'],
	['win feature', 'play feature'],
	['total bet', 'total play'],
	// longer words built on a restricted one ("Paytable", "paying"): \b alone would let these slip through
	['pay tables', 'win tables'],
	['pay table', 'win table'],
	['paytables', 'win tables'],
	['paytable', 'win table'],
	['paylines', 'win lines'],
	['payline', 'win line'],
	['payable', 'winnable'],
	['paying', 'winning'],
	['buying', 'playing'],
	['buyers', 'players'],
	['buyer', 'player'],
	['wagering', 'playing'],
	['wagered', 'played'],
	['staking', 'playing'],
	['staked', 'played'],
	['gambled', 'played'],
	['purchasing', 'playing'],
	['purchasable', 'playable'],
	['deposited', 'added'],
	['depositing', 'getting coins'],
	['withdrawing', 'redeeming'],
	['withdrawal', 'redemption'],
	['credited', 'added'],
	['cashing', 'activating'],
	['paid out', 'won'],
	['pays out', 'wins'],
	['pay out', 'win'],
	['cost of', 'price of'],
	// (2026-12-01, Stake support: "cost" on its own counts too, not just "cost of")
	['modes that cost more than', 'modes priced above'],
	['makes each spin cost', 'prices each spin at'],
	['costing', 'priced at'],
	['costs', 'prices'],
	['cost', 'price'],
	['betting', 'playing'],
	['rebet', 'respin'],
	['bets', 'plays'],
	['bet', 'play'],
	['bought', 'instantly triggered'],
	['buys', 'plays'],
	['buy', 'play'],
	['purchased', 'played'],
	['purchases', 'plays'],
	['purchase', 'play'],
	['payouts', 'wins'],
	['payout', 'win'],
	['payers', 'winners'],
	['payer', 'winner'],
	['pays', 'wins'],
	['paid', 'won'],
	['pay', 'win'],
	['wagers', 'plays'],
	['wager', 'play'],
	['gambling', 'playing'],
	['gamble', 'play'],
	// (the game's own "a Shroom cashes them in": no "cash" in any form)
	['cashes them in', 'activates them'],
	['cash them in', 'activate them'],
	['cashed in', 'activated'],
	['cashes in', 'activates'],
	['cash in', 'activate'],
	['cash', 'coins'],
	['money', 'coins'],
	['credits', 'balance'],
	['credit', 'balance'],
	['currency', 'token'],
	['deposits', 'get coins'],
	['deposit', 'get coins'],
	['funds', 'balance'],
	['fund', 'balance'],
	['withdrawals', 'redemptions'],
	['withdraw', 'redeem'],
	['stakes', 'play amounts'],
	['stake', 'play amount'],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERN = new RegExp(`\\b(${PHRASES.map(([p]) => escape(p).replace(/ /g, '\\s+')).join('|')})\\b`, 'gi');
const LOOKUP = new Map(PHRASES.map(([p, r]) => [p, r]));

/** the replacement in the original's case: ALL CAPS, Capitalised or lower */
const matchCase = (original: string, replacement: string) => {
	if (original === original.toUpperCase() && /[A-Z]/.test(original)) return replacement.toUpperCase();
	if (/[A-Z]/.test(original[0])) {
		// a single Capitalised word ("Paytable") or Title Case phrase ("Total Bet") stays Title Case: "Win Table", "Total Play"
		const words = original.split(/\s+/);
		const title = words.every((w) => /^[A-Z]/.test(w));
		return title
			? replacement.replace(/(^|\s)([a-z])/g, (_, s, c) => s + c.toUpperCase())
			: replacement[0].toUpperCase() + replacement.slice(1);
	}
	return replacement;
};

/** a player-facing string in social casino wording */
export const socialText = (text: string) =>
	text.replace(PATTERN, (m) => matchCase(m, LOOKUP.get(m.toLowerCase().replace(/\s+/g, ' ')) ?? m));

const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt', 'aria-description'];

const fixText = (node: Text) => {
	const v = node.nodeValue;
	if (!v) return;
	const s = socialText(v);
	if (s !== v) node.nodeValue = s;
};
const fixElement = (el: Element) => {
	for (const a of ATTRIBUTES) {
		const v = el.getAttribute(a);
		if (!v) continue;
		const s = socialText(v);
		if (s !== v) el.setAttribute(a, s);
	}
};
const fixTree = (root: Node) => {
	if (root.nodeType === Node.TEXT_NODE) return fixText(root as Text);
	if (root.nodeType !== Node.ELEMENT_NODE) return;
	fixElement(root as Element);
	const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
	for (let n = walk.nextNode(); n; n = walk.nextNode()) {
		if (n.nodeType === Node.TEXT_NODE) fixText(n as Text);
		else fixElement(n as Element);
	}
};

/** Svelte action: keeps `node` and everything rendered inside it in social wording while `active` is true */
export const socialize = (node: HTMLElement, active: boolean) => {
	let observer: MutationObserver | undefined;
	const start = () => {
		if (observer || typeof MutationObserver === 'undefined') return;
		fixTree(node);
		observer = new MutationObserver((records) => {
			for (const r of records) {
				if (r.type === 'characterData') fixText(r.target as Text);
				else if (r.type === 'attributes') fixElement(r.target as Element);
				else r.addedNodes.forEach(fixTree);
			}
		});
		observer.observe(node, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
	};
	const stop = () => {
		observer?.disconnect();
		observer = undefined;
	};
	if (active) start();
	return {
		update(next: boolean) {
			if (next) start();
			else stop();
		},
		destroy: stop,
	};
};
