// Development builds only: lets the game talk to the local Stake RGS (scripts/local_rgs.py) without a certificate.
// The engine always calls `https://{rgs_url}`, as Stake requires. When rgs_url points at this computer
// (localhost / 127.0.0.1), dev builds send those calls over plain HTTP instead. Production builds never include
// this (import.meta.env.DEV is false there), and on Stake rgs_url is always Stake's own HTTPS address.

const LOCAL = /^https:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//;

export const enableDevLocalRgs = () => {
	if (!import.meta.env.DEV || typeof window === 'undefined') return;
	const w = window as typeof window & { __santaPawsLocalRgs?: boolean };
	if (w.__santaPawsLocalRgs) return;
	w.__santaPawsLocalRgs = true;
	const realFetch = window.fetch.bind(window);
	window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		if (LOCAL.test(url)) {
			const local = url.replace(/^https:/, 'http:');
			return realFetch(typeof input === 'string' || input instanceof URL ? local : new Request(local, input), init);
		}
		return realFetch(input, init);
	};
	console.info('[Santa Paws] dev build: RGS calls to https://localhost go over http (local RGS)');
};
