/** Texts of which each piece can look another way. */
import { expect, test } from 'bun:test';

import { withTableText } from '../src/editor/tableLooks';
import { newShape } from '../src/file/fresh';
import { readHtml } from '../src/file/html';
import { writeHtml } from '../src/file/htmlWrite';
import { newPage, TEXT_LOOK, type RichText } from '../src/model';
import {
  lettersSeen,
  settledLetters,
  sliced,
  spliced,
  withLetters,
  withoutLetters,
} from '../src/runs';
import { thingId } from './ids';

const PLAIN: RichText = [{ text: 'Sign in now' }];
const MIXED: RichText = [{ text: 'Sign ' }, { text: 'in', bold: true }, { text: ' now' }];
const BOLD = { ...TEXT_LOOK, bold: true };

test('a part of a text gets another look, and loses it again', () => {
  expect(withLetters(PLAIN, [5, 7], { bold: true }, TEXT_LOOK)).toEqual(MIXED);
  expect(withLetters(MIXED, [6, 7], { color: '#ff0000' }, TEXT_LOOK)).toEqual([
    { text: 'Sign ' },
    { text: 'i', bold: true },
    { text: 'n', bold: true, color: '#ff0000' },
    { text: ' now' },
  ]);
  // What is as the whole text is anyway is not said again
  expect(withLetters(MIXED, [0, 11], { bold: false }, TEXT_LOOK)).toEqual(PLAIN);
  expect(withLetters(MIXED, [0, 11], undefined, TEXT_LOOK)).toEqual(PLAIN);
  expect(sliced(MIXED, 4, 6)).toEqual([{ text: ' ' }, { text: 'i', bold: true }]);
});

test('what is put in looks as the letter before it', () => {
  expect(spliced(MIXED, [7, 7], 'to')).toEqual([
    { text: 'Sign ' },
    { text: 'into', bold: true },
    { text: ' now' },
  ]);
  expect(spliced(MIXED, [0, 5], 'Log ')).toEqual([
    { text: 'Log ' },
    { text: 'in', bold: true },
    { text: ' now' },
  ]);
});

test('the buttons say what all of the chosen letters have', () => {
  expect(lettersSeen(MIXED, [5, 7], TEXT_LOOK)).toMatchObject({ bold: true, size: TEXT_LOOK.size });
  expect(lettersSeen(MIXED, [4, 7], TEXT_LOOK).bold).toBe(false);
  expect(lettersSeen(MIXED, [7, 7], TEXT_LOOK).bold).toBe(true);
  const colored: RichText = [{ text: 'a', color: '#ff0000' }, { text: 'b' }];
  expect(lettersSeen(colored, [0, 2], TEXT_LOOK).color).toBeUndefined();
  expect(lettersSeen([], [0, 0], BOLD).bold).toBe(true);
});

test('where a part of a bold text is not bold, only the rest is', () => {
  const text = withLetters(PLAIN, [5, 7], { bold: false }, BOLD);
  const settled = settledLetters(text, BOLD);
  expect(settled.look).toEqual({ bold: false });
  expect(settled.text).toEqual([
    { text: 'Sign ', bold: true },
    { text: 'in' },
    { text: ' now', bold: true },
  ]);
  expect(settledLetters(MIXED, BOLD)).toEqual({ text: MIXED, look: {} });
  const html = writeHtml([{ text: 'a', bold: false }]);
  expect(readHtml(html)).toEqual([{ text: 'a', bold: false }]);
});

test('a look for the whole text takes the place of that of its letters', () => {
  const text: RichText = [{ text: 'a', bold: true, color: '#ff0000' }, { text: 'b' }];
  expect(withoutLetters(text, { bold: false })).toEqual([
    { text: 'a', color: '#ff0000' },
    { text: 'b' },
  ]);
  expect(withoutLetters(text, { align: 'left' })).toBe(text);
  const shape = {
    ...newShape('rounded', thingId('layer'), { x: 0, y: 0, width: 9, height: 9 }),
    text,
  };
  const page = { ...newPage('Page'), things: [shape] };
  const [now] = withTableText(page, [shape.id], { bold: true, color: '#000000' }).things;
  expect(now?.text).toEqual([{ text: 'ab' }]);
});
