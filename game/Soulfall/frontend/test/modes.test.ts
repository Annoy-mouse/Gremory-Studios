import { describe, expect, it } from 'vitest';
import { MODES } from '../src/config/modes';

describe('modes', () => {
  it('has five modes with expected costs', () => {
    expect(Object.values(MODES).map((m) => m.cost)).toEqual([1, 30, 100, 200, 500]);
  });
});
