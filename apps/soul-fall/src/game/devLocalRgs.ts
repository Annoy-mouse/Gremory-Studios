// Development builds only: lets the game talk to the local Stake RGS (scripts/local_rgs.py) without a certificate.
// The engine always calls `https://{rgs_url}`, as Stake requires. When rgs_url points at this computer
// (localhost / 127.0.0.1), dev builds send those calls over plain HTTP instead. Production builds never include
// this (import.meta.env.DEV is false there), and on Stake rgs_url is always Stake's own HTTPS address.

const LOCAL = /^https:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;

/** Local RGS settings used when a dev build is opened without them (e.g. plain http://localhost:3001/). */
const LOCAL_DEFAULTS = { sessionID: 'local', rgs_url: 'localhost:7081', lang: 'en', device: 'desktop' };

/**
 * Dev builds only: if the address has no rgs_url (and isn't a replay link), reload once with the local RGS settings
 * added, so the game never fails with "Failed to fetch" after the loading screen. Returns true when it reloads.
 */
const addLocalRgsParams = () => {
	const url = new URL(window.location.href);
	if (url.searchParams.get('rgs_url') || url.searchParams.get('replay') === 'true') return false;
	for (const [key, value] of Object.entries(LOCAL_DEFAULTS)) {
		if (!url.searchParams.get(key)) url.searchParams.set(key, value);
	}
	console.info('[Soul Fall] dev build: no rgs_url in the address, using the local RGS (localhost:7081)');
	window.location.replace(url.href);
	return true;
};

export const enableDevLocalRgs = () => {
	if (!import.meta.env.DEV || typeof window === 'undefined') return;
	if (addLocalRgsParams()) return;
	const w = window as typeof window & { __soulFallLocalRgs?: boolean };
	if (w.__soulFallLocalRgs) return;
	w.__soulFallLocalRgs = true;
	const realFetch = window.fetch.bind(window);
	window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		if (LOCAL.test(url)) {
			const local = url.replace(/^https:/, 'http:');
			return realFetch(typeof input === 'string' || input instanceof URL ? local : new Request(local, input), init);
		}
		return realFetch(input, init);
	};
	console.info('[Soul Fall] dev build: RGS calls to https://localhost go over http (local RGS)');
};
