import _ from 'lodash';
import type { Messages } from '@lingui/core';

import type { Language } from 'state-shared';

export type MessagesMap = Record<Language, Messages>;

// each map may cover only some languages (a game's own map is often just en and zh). The result is typed as a full
// map, as it was before: a language no map covers has no messages and falls back to the message ids
export const mergeMessagesMaps = (messagesMapList: Partial<MessagesMap>[]) => {
	const merged = messagesMapList
		.filter(Boolean)
		.reduce<MessagesMap>((acc, current) => _.merge(acc, current), {} as MessagesMap);

	return merged;
};
