/** Texts where there is no browser to ask are as wide as in Arial. */
import { expect, test } from 'bun:test';

import { guessed } from '../src/draw/text';

const font = { size: 1000, family: 'Arial', bold: false, italic: false };
const wide = (text: string, bold = false): number => Math.round(guessed(text, { ...font, bold }));

test('letters are as wide as in Arial', () => {
  expect([wide('i'), wide('W'), wide('Sign in')]).toEqual([222, 944, 3057]);
  expect([wide('i', true), wide('m', true)]).toEqual([278, 889]);
});
test('one with an accent is as wide as without it, and Japanese ones are square', () => {
  expect(wide('é')).toBe(wide('e'));
  expect(wide('日本')).toBe(2000);
});
