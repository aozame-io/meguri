/** The keyboard on the glass: how far the drawing moves for the field to be seen over it. */
import { expect, test } from 'bun:test';

import { pushFor } from '../src/editor/keyboards';

test('the field comes over the keyboard, with its first line before its last', () => {
  const seen = { top: 100, bottom: 400 };
  expect(pushFor({ top: 200, bottom: 220 }, seen)).toBe(0);
  expect(pushFor({ top: 500, bottom: 520 }, seen)).toBe(-132);
  expect(pushFor({ top: 50, bottom: 70 }, seen)).toBe(62);
  expect(pushFor({ top: 300, bottom: 900 }, seen)).toBe(-188);
});
