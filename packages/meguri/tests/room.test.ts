/** Where the panels go in windows of different sizes (src/panels.ts). */
import { expect, test } from 'bun:test';

import { NARROW_PANELS, PANELS, rearranged, roomOf } from '../src/panels';

test('a phone is narrow, on its side it is low too, and a tablet is neither', () => {
  expect(roomOf({ width: 393, height: 700 })).toEqual({ narrow: true, short: false });
  expect(roomOf({ width: 734, height: 300 })).toEqual({ narrow: true, short: true });
  expect(roomOf({ width: 393, height: 300 })).toEqual({ narrow: true, short: false });
  expect(roomOf({ width: 768, height: 900 })).toEqual({ narrow: false, short: false });
});

test('a turned phone keeps its panel, and one that gets room has those of a large window', () => {
  const open = { ...NARROW_PANELS, format: true };
  const side = { narrow: true, short: true };
  expect(rearranged(open, side)).toEqual({ ...open, short: true });
  expect(rearranged(open, { narrow: false, short: false })).toEqual(PANELS);
  expect(rearranged(PANELS, side)).toEqual({ ...NARROW_PANELS, short: true });
});
