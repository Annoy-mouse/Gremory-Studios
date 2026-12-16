import _ from 'lodash';
import { stateBet } from 'state-shared';
import { createPlayBookUtils } from 'utils-book';
import { createGetEmptyPaddedBoard } from 'utils-slots';

import { SYMBOL_SIZE, REEL_PADDING, SYMBOL_INFO_MAP, BOARD_DIMENSIONS } from './constants';
import { eventEmitter } from './eventEmitter';
import type { Bet, BookEventOfType } from './typesBookEvent';
import { bookEventHandlerMap, jumpToResult } from './bookEventHandlerMap';
import { isSkipping, setRoundPlaying } from './skip';
import type { RawSymbol, SymbolState } from './types';

// general utils
export const { getEmptyBoard } = createGetEmptyPaddedBoard({ reelsDimensions: BOARD_DIMENSIONS });
export const { playBookEvent, playBookEvents } = createPlayBookUtils({ bookEventHandlerMap });
export const playBet = async (bet: Bet) => {
	stateBet.winBookEventAmount = 0;
	const events = bet.state;
	// the round's ending: its last total and everything after it. A tap to finish (skip.ts) jumps to here.
	const ending = _.findLastIndex(events, (e) => e?.type === 'setTotalWin');
	setRoundPlaying(true);
	try {
		for (let i = 0; i < events.length; i++) {
			if (isSkipping() && ending > i) {
				jumpToResult(events.slice(0, ending));
				i = ending;
			}
			await playBookEvent(events[i], { bookEvents: events });
		}
	} finally {
		setRoundPlaying(false);
	}
	eventEmitter.broadcast({ type: 'stopButtonEnable' });
};

// resume bet
// what createBonusSnapshot (bookEventHandlerMap.ts) replays to rebuild the round (soulReplay.ts):
// the board, the open cells, the Scatters and, in a feature, every soul event
const BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT: string[] = [
	'reveal',
	'winInfo',
	'unlock',
	'cascade',
	'scatterLanding',
	'freegame_trigger',
	'featureSpin',
	'soul',
	'golden_replace',
	'prism_resolution',
	'baseSoul',
	'judgement',
	'soulFall',
	'scales',
	'rift',
	'setTotalWin',
];

export const convertTorResumableBet = (betToResume: Bet) => {
	// where the RGS says the round stopped (the game records it at the feature's start and each feature
	// spin); with nothing recorded (a base-game round cut off) the round plays again from its start
	const recorded = Number(betToResume.event);
	const resumingIndex = Number.isFinite(recorded) && betToResume.event !== null ? recorded : 0;
	const bookEventsBeforeResume = betToResume.state.filter(
		(_, eventIndex) => eventIndex < resumingIndex,
	);
	const bookEventsAfterResume = betToResume.state.filter(
		(_, eventIndex) => eventIndex >= resumingIndex,
	);

	const bookEventToCreateSnapshot: BookEventOfType<'createBonusSnapshot'> = {
		index: 0,
		type: 'createBonusSnapshot',
		bookEvents: bookEventsBeforeResume.filter((bookEvent) =>
			BOOK_EVENT_TYPES_TO_RESERVE_FOR_SNAPSHOT.includes(bookEvent.type),
		),
	};

	const stateToResume = [bookEventToCreateSnapshot, ...bookEventsAfterResume];

	return { ...betToResume, state: stateToResume };
};

// other utils
export const getSymbolX = (reelIndex: number) => SYMBOL_SIZE * (reelIndex + REEL_PADDING);
export const getSymbolY = (symbolIndexOfBoard: number) => (symbolIndexOfBoard + 0.5) * SYMBOL_SIZE;

export const getSymbolKey = ({ rawSymbol }: { rawSymbol: RawSymbol }) => {
	if (rawSymbol.multiplier !== undefined) {
		return `${rawSymbol.name}_${rawSymbol.multiplier}` as keyof typeof SYMBOL_INFO_MAP;
	}
	return rawSymbol.name as keyof typeof SYMBOL_INFO_MAP;
};

export const getSymbolInfo = ({
	rawSymbol,
	state,
}: {
	rawSymbol: RawSymbol;
	state: SymbolState;
}) => {
	const symbolKey = getSymbolKey({ rawSymbol });
	return SYMBOL_INFO_MAP[symbolKey][state];
};
