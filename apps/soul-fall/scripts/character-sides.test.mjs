import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { characterSideOf } from '../src/game/characterSide.ts';

test('character reactions follow all touched board zones', () => {
	assert.equal(characterSideOf([[0, 0], [6, 1]]), 'angel');
	assert.equal(characterSideOf([[8, 0], [13, 1]]), 'demon');
	assert.equal(characterSideOf([[6, 0], [7, 0], [8, 0]]), 'both');
	assert.equal(characterSideOf([[7, 0]]), undefined);
	assert.equal(characterSideOf([]), undefined);
});
