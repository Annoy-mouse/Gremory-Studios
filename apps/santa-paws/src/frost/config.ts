// Frost symbols: every tunable number in one place (timings in seconds, sizes as fractions of the cell size).

export type Quality = 'ultra' | 'high' | 'mobile' | 'low';

export type QualityProfile = {
	/** atlas resolution: hd = 512 px tiles, sd = 256 px tiles */
	tier: 'hd' | 'sd';
	/** snowflakes drifting inside each cube while idle */
	idleSnow: number;
	/** occasional light sweep across the letter (uses a mask while it runs) */
	idleSweep: boolean;
	/** frost glimmers, corner glints and rare magic sparkles while idle */
	idleSparkle: boolean;
	/** multiplier on every particle burst */
	particles: number;
	/** ice shards the cube breaks into */
	caseShards: number;
	/** large pieces the letter breaks into */
	letterChunks: number;
	/** soft light along the cracks */
	crackGlow: boolean;
	/** cold shockwave ring on the shatter */
	shockwave: boolean;
	/** light streaks thrown out by the shatter */
	streaks: number;
};

export const QUALITY: Record<Quality, QualityProfile> = {
	ultra: { tier: 'hd', idleSnow: 9, idleSweep: true, idleSparkle: true, particles: 1, caseShards: 30, letterChunks: 11, crackGlow: true, shockwave: false, streaks: 8 },
	high: { tier: 'hd', idleSnow: 6, idleSweep: true, idleSparkle: true, particles: 0.7, caseShards: 24, letterChunks: 9, crackGlow: true, shockwave: false, streaks: 5 },
	mobile: { tier: 'sd', idleSnow: 3, idleSweep: false, idleSparkle: true, particles: 0.45, caseShards: 16, letterChunks: 7, crackGlow: true, shockwave: false, streaks: 3 },
	low: { tier: 'sd', idleSnow: 0, idleSweep: false, idleSparkle: false, particles: 0.25, caseShards: 10, letterChunks: 5, crackGlow: false, shockwave: false, streaks: 0 },
};

/** Win sequence stage start times (seconds from the symbol's own start). */
export const WIN = {
	crack: 0.15,
	break: 0.35,
	shatter: 0.5,
	aftermath: 0.75,
	end: 1.05,
	/** delay between neighbouring symbols as the energy pulse travels through a winning group */
	pulseStagger: 0.06,
	/** offset between simultaneous groups */
	groupOffset: 0.04,
};

/** Look of the effects. Distances are fractions of the cell size. */
export const LOOK = {
	/** the art renders -VIEW..VIEW cell half-sizes (render_symbol.py), so snow and crystals can overhang the cell */
	view: 1.15,
	/** inside of the cube, as a fraction of the cell half-size */
	inner: 0.8,
	/** the letter's box in cell half-sizes, y down (fracture seeds for the letter go here) */
	letterBox: { x0: -0.66, y0: -0.78, x1: 0.66, y1: 0.74 },
	winTint: 0xfff0c4,
	crackTint: 0xd8f2ff,
	coreTint: 0xfff4dc,
	magicTint: 0xffd36b,
	recogniseScale: 1.06,
	crackShake: 0.012,
	crackWidth: 0.0045,
	crackGlowWidth: 0.02,
	separation: 0.05,
	/** pixels per second per cell size */
	chunkSpeed: [1.2, 2.4] as [number, number],
	shardSpeed: [2.4, 4.6] as [number, number],
	gravity: 9,
	landDrop: 0.05,
	landSquash: 0.93,
};
