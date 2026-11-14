// Bauble animation settings (seconds; distances as fractions of the cell size; angles in radians).
export const BAUBLE = {
	time: {
		/** landing (drop + bounce) ends and the fast spin starts */
		spin: 0.12,
		/** the spin is visibly slowing */
		slow: 0.45,
		/** the value has turned to the front: light sweep */
		reveal: 0.75,
		/** two-beat heartbeat of the lettering */
		heartbeat: 0.9,
	},
	/** strength of the extra gloss layer (the renders already contain their main highlights) */
	sheen: 0.22,
	/** how far above its place it drops in from */
	dropFrom: 0.12,
	/** full turns of the globe spin before it settles (plus 0-1 random) */
	spinTurns: 3,
	/** the swing the landing gives it */
	landSwing: 0.07,
	/** gentle sway while held */
	holdSway: 0.025,
	holdPeriod: 1.8,
	heartbeat: { first: 1.13, second: 1.06 },
	fall: {
		/** the small tilt as it lets go */
		release: 0.1,
		/** cell sizes per second squared */
		gravity: 26,
		/** safety cap only (a very tall screen); every bauble uses the same gravity */
		max: 1.2,
	},
};
