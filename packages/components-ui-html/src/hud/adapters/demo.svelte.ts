// Demo adapter: a self-contained fake game for Storybook and previews. Mirrors the engine's rules (idle gating,
// slam-stop, autoplay limits, bonus pricing) so every HUD state can be shown without a running game.
import type { HudAdapter, HudAutoplayOptions, HudBonus, HudRound, HudSpinState } from '../types';

export type DemoHudOptions = {
	balance?: number;
	bet?: number;
	betOptions?: number[];
	currency?: string;
	/** start mid-round */
	spinning?: boolean;
	/** start with autoplay running */
	autoplay?: number;
	turbo?: boolean;
	/** turn controls off as a jurisdiction would */
	disable?: Partial<{ autoplay: boolean; turbo: boolean; buyBonus: boolean }>;
	bonuses?: HudBonus[];
	/** seed some history rounds */
	history?: number;
	/** chance a demo round triggers a feature (for stop-on-feature) */
	featureChance?: number;
	/** start with this activate mode switched on */
	active?: string;
	/** social casino wording */
	social?: boolean;
};

export const DEMO_BONUSES: HudBonus[] = [
	{ id: 'ENHANCER', title: 'Bonus boost', description: 'Each spin is 5× more likely to trigger free spins.', costMultiplier: 1.5, type: 'activate', volatility: 2 },
	{ id: 'BUY_NORMAL', title: 'Free spins', description: '10 free spins with sticky multipliers.', costMultiplier: 100, type: 'buy', volatility: 3 },
	{ id: 'BUY_SUPER', title: 'Super free spins', description: '12 free spins; multipliers never reset.', costMultiplier: 300, type: 'buy', volatility: 4 },
	{ id: 'BUY_LEGENDARY', title: 'Legendary spins', description: 'Guaranteed big multipliers from the first spin.', costMultiplier: 1000, type: 'buy', volatility: 5 },
	{ id: 'MULT_DROP', title: 'Multiplier drop', description: 'Two multipliers on every opening grid.', costMultiplier: 75, type: 'activate', volatility: 4 },
	{ id: 'DEGEN', title: 'Degen spin', description: 'Two huge multipliers, premium symbols only.', costMultiplier: 1000, type: 'activate', volatility: 5 },
];

const DEFAULT_BETS = [0.1, 0.2, 0.4, 0.6, 0.8, 1, 2, 4, 6, 8, 10, 20, 50, 100];

export const createDemoHudAdapter = (o: DemoHudOptions = {}) => {
	const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: o.currency ?? 'USD' });

	const s = $state({
		balance: o.balance ?? 1000,
		bet: o.bet ?? 1,
		win: 0,
		idle: !o.spinning,
		stopLocked: false,
		auto: o.autoplay ?? 0,
		autoTotal: o.autoplay ?? 0,
		turbo: (o.turbo ? 1 : 0) as 0 | 1 | 2,
		sound: 1,
		music: 0.6,
		active: (o.active ?? null) as string | null,
		history: [] as HudRound[],
	});
	let limits: HudAutoplayOptions | null = null;
	let lossSoFar = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let nextId = 1;
	const bonuses = o.bonuses ?? DEMO_BONUSES;
	const featureChance = o.featureChance ?? 0.04;

	// seeded history
	for (let i = 0; i < (o.history ?? 0); i++) {
		const bet = DEFAULT_BETS[(i * 7) % 8];
		const r = (Math.sin(i * 12.9898) + 1) / 2;
		s.history.push({ id: String(nextId++), time: Date.now() - i * 41_000, mode: i % 9 === 4 ? 'Free spins' : 'Base game', bet, win: r > 0.55 ? Math.round(bet * r * r * 60 * 100) / 100 : 0 });
	}

	const cost = () => s.bet * (bonuses.find((b) => b.id === s.active)?.costMultiplier ?? 1);
	const roundMs = () => (s.turbo === 2 ? 250 : s.turbo === 1 ? 500 : 1300);

	const finish = (mode: string, paid: number) => {
		const roll = Math.random();
		const mult = roll < 0.62 ? 0 : roll < 0.9 ? 0.2 + Math.random() * 2 : roll < 0.985 ? 2 + Math.random() * 15 : 20 + Math.random() * 180;
		const win = Math.round(s.bet * mult * 100) / 100;
		s.win = win;
		s.balance = Math.round((s.balance + win) * 100) / 100;
		s.history = [{ id: String(nextId++), time: Date.now(), mode, bet: paid, win }, ...s.history].slice(0, 200);
		s.idle = true;
		s.stopLocked = false;
		const feature = Math.random() < featureChance;

		if (s.auto !== 0) {
			lossSoFar += paid - win;
			const stop =
				(limits?.lossLimit != null && lossSoFar >= limits.lossLimit) ||
				(limits?.singleWinLimit != null && win >= limits.singleWinLimit) ||
				(limits?.stopOnFeature && feature) ||
				cost() > s.balance;
			s.auto = s.auto === Infinity ? Infinity : s.auto - 1;
			if (stop) s.auto = 0;
			if (s.auto !== 0) timer = setTimeout(() => play('Base game'), 380);
		}
	};

	const play = (mode: string, price = cost()) => {
		if (!s.idle || price > s.balance) {
			s.auto = 0;
			return;
		}
		s.idle = false;
		s.win = 0;
		s.balance = Math.round((s.balance - price) * 100) / 100;
		timer = setTimeout(() => finish(mode, price), roundMs());
	};

	const adapter: HudAdapter = {
		balance: () => s.balance,
		win: () => s.win,
		bet: () => s.bet,
		betOptions: () => o.betOptions ?? DEFAULT_BETS,
		format: (n) => fmt.format(n),
		spinState: (): HudSpinState => (s.idle ? (cost() <= s.balance ? 'spin' : 'spin_disabled') : s.stopLocked ? 'stop_disabled' : 'stop'),
		isIdle: () => s.idle,
		insufficientBalance: () => cost() > s.balance,
		autoplayRemaining: () => s.auto,
		autoplayTotal: () => s.autoTotal,
		turbo: () => s.turbo > 0,
		turboLevel: () => s.turbo,
		sound: () => s.sound > 0,
		music: () => s.music > 0,
		soundVolume: () => s.sound,
		musicVolume: () => s.music,
		bonuses: () => bonuses.map((b) => ({ ...b, active: b.id === s.active })),
		spinCostMultiplier: () => cost() / s.bet,
		history: () => s.history,
		social: () => !!o.social,
		capabilities: () => ({
			autoplay: !o.disable?.autoplay,
			turbo: !o.disable?.turbo,
			buyBonus: !o.disable?.buyBonus,
			spacebar: true,
			sound: true,
			music: true,
			history: true,
			stopOnFeature: true,
		}),
		spin: () => {
			if (s.idle) play(s.active ? (bonuses.find((b) => b.id === s.active)?.title ?? 'Base game') : 'Base game');
			else if (!s.stopLocked) {
				// slam-stop: finish the round now
				s.stopLocked = true;
				clearTimeout(timer);
				timer = setTimeout(() => finish('Base game', cost()), 120);
			}
		},
		setBet: (v) => {
			if (s.idle && s.auto === 0) s.bet = v;
		},
		startAutoplay: (opts) => {
			if (!s.idle) return;
			limits = opts;
			lossSoFar = 0;
			s.auto = opts.rounds;
			s.autoTotal = opts.rounds;
			play('Base game');
		},
		stopAutoplay: () => {
			s.auto = 0;
		},
		setTurbo: (v) => (s.turbo = v ? 1 : 0),
		setTurboLevel: (v) => (s.turbo = v),
		setSound: (v) => (s.sound = v ? 1 : 0),
		setMusic: (v) => (s.music = v ? 1 : 0),
		setSoundVolume: (v) => (s.sound = v),
		setMusicVolume: (v) => (s.music = v),
		buyBonus: (id) => {
			const b = bonuses.find((x) => x.id === id);
			if (!b || !s.idle) return;
			if (b.type === 'activate') s.active = id;
			else play(b.title, b.costMultiplier * s.bet);
		},
		deactivateBonus: () => (s.active = null),
		notifyFeature: () => {
			if (limits?.stopOnFeature) s.auto = 0;
		},
	};

	if (o.spinning) timer = setTimeout(() => finish('Base game', cost()), 60_000);
	if (o.autoplay && !o.spinning) {
		limits = { rounds: o.autoplay, lossLimit: null, singleWinLimit: null, stopOnFeature: false };
		queueMicrotask(() => play('Base game'));
	}

	return Object.assign(adapter, {
		/** stop timers (call on unmount) */
		destroy: () => clearTimeout(timer),
		/** test hook: set the balance */
		setBalance: (v: number) => (s.balance = v),
	});
};
