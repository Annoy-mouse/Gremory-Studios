// Christmas tree Scatter: every tunable number in one place (seconds; sizes as fractions of the cell size).

/** stage start times of the 3+ Scatter bonus celebration (seconds from the tree's own start) */
export const CELEBRATE = {
	confirm: 0,
	awaken: 0.2,
	buildup: 0.5,
	grand: 0.85,
	settle: 1.35,
	end: 1.85,
	/** delay between trees as the golden energy travels from one to the next */
	treeStagger: 0.07,
};

export const SCATTER = {
	/** landing squash (scale x, scale y) the tree springs back from */
	landSquash: [1.07, 0.88] as const,
	/** a second (or later) Scatter lands harder */
	landSquashStrong: [1.1, 0.84] as const,
	/** bauble kick on landing (radians) */
	baubleKick: 0.22,
	/** idle bauble sway (radians) */
	baubleSway: 0.045,
	/** seconds between idle star shimmers */
	starEvery: [2.6, 4.6] as const,
	/** seconds between idle light sweeps across the S */
	sweepEvery: [4.5, 7.5] as const,
	/** anticipation: S pulse size and period */
	pulse: 1.07,
	pulsePeriod: 0.42,
	/** light colour of the warm glow behind the tree */
	glowTint: 0xffc861,
	gold: [0xfff2b0, 0xffd45a, 0xffb02e] as const,
};
