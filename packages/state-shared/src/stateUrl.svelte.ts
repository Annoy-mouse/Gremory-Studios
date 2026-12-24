import { locales } from 'config-lingui';
import { page } from '$app/state';

export type Language = (typeof locales)[number];

export type Key =
	// keys for play
	| 'sessionID'
	| 'rgs_url'
	| 'lang'
	| 'currency'
	| 'device'
	| 'social'
	| 'demo'
	// keys for replay 
	| 'replay'
	| 'amount'
	| 'game'
	| 'mode'
	| 'version'
	| 'event'
	;

const getUrlSearchParam = (key: Key) => page.url.searchParams.get(key) as string;

// params for play
const lang = () =>
	getUrlSearchParam('lang') === 'br' ? 'pt' : (getUrlSearchParam('lang') as Language) || 'en';
const sessionID = () => getUrlSearchParam('sessionID') || '';
const rgsUrl = () => getUrlSearchParam('rgs_url') || '';
const social = () => getUrlSearchParam('social') === 'true';

const currency = () => getUrlSearchParam('currency') || '';

// params for replay
// a replay is either a Stake replay link (?replay=true&game=&version=&mode=&event=&amount=&currency=) or a round from
// the in-game history played back on the spot (setLocalReplay). Either way nothing is sent to the RGS while it plays.
const replayOverride = $state({ on: false });
export const setLocalReplay = (on: boolean) => {
	replayOverride.on = on;
};
const replay = () => replayOverride.on || getUrlSearchParam('replay') === 'true';
/** a Stake replay link (not an in-game history replay) */
const replayLink = () => getUrlSearchParam('replay') === 'true';
const amount = () => Number(getUrlSearchParam('amount')) || 0;
const game = () => getUrlSearchParam('game') || '';
const version = () => getUrlSearchParam('version') || '';
const mode = () => getUrlSearchParam('mode') || '';
const event = () => getUrlSearchParam('event') || '';

export const stateUrlDerived = {
	// states for play
	lang,
	sessionID,
	rgsUrl,
	social,
	currency,
	// states for replay
	replay,
	replayLink,
	amount,
	game,
	mode,
	version,
	event,
};
