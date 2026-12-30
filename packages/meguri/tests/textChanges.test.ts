/** What has changed in a text since an earlier state of it, and one change put back. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, property } from 'fast-check';
import { lexer } from 'marked';

import { blocksOf, lexerOf, sourceOf } from '../src/markdownBlocks';
import {
  changedWords,
  comparedTexts,
  samePlaces,
  takenBack,
  type TextChange,
} from '../src/textChanges';

const read = lexerOf(lexer);
const blocks = (source: string) => blocksOf(source, read);
const isChange = (part: { kind: string }): part is TextChange => part.kind !== 'same';
const changes = (was: string, now: string): TextChange[] =>
  comparedTexts(blocks(was), blocks(now)).filter(isChange);
const told = (was: string, now: string): string[] =>
  changes(was, now).map(
    (one) =>
      `${one.kind}: ${one.was.map(({ text }) => text).join(' ')} > ${one.now.map(({ text }) => text).join(' ')}`,
  );
const back = (was: string, now: string, which = 0): string => {
  const change = changes(was, now)[which];
  if (change === undefined) throw new Error('no change');
  return sourceOf(takenBack(blocks(was), blocks(now), change));
};

test('what is new, gone and changed is told apart', () => {
  expect(told('# A\n\none\n\ntwo\n', '# A\n\none\n\nmore\n\ntwo\n')).toEqual(['new:  > more']);
  expect(told('# A\n\none\n\ntwo\n', '# A\n\ntwo\n')).toEqual(['gone: one > ']);
  expect(told('a\n\nb\n\nc\n', 'a\n\nB\n\nc\n')).toEqual(['changed: b > B']);
  expect(told('a\n\nb\n', 'a\n\n\n\nb\n')).toEqual([]);
});
test('one that was put in other words is found beside those that are new and gone', () => {
  const was = 'Old and useless\n\nWe ship it on Monday\n\nend\n';
  const now = 'We ship it on Friday\n\nAll that is new\n\nend\n';
  expect(told(was, now)).toEqual([
    'gone: Old and useless > ',
    'changed: We ship it on Monday > We ship it on Friday',
    'new:  > All that is new',
  ]);
});
describe('one change is put back', () => {
  test('and the others stay', () => {
    expect(back('a\n\nb\n\nc\n', 'A\n\nb\n\nC\n')).toBe('a\n\nb\n\nC\n');
    expect(back('a\n\nb\n\nc\n', 'A\n\nb\n\nC\n', 1)).toBe('A\n\nb\n\nc\n');
  });
  test('also at the end of the file', () => {
    expect(back('a\n\nb\n', 'a\n')).toBe('a\n\nb\n');
    expect(back('a\n', 'a\n\nb\n')).toBe('a\n');
    expect(back('b\n', 'a\n\nb\n')).toBe('b\n');
  });
});
test('with all of them put back, every block is as it was', () => {
  const text = array(constantFrom('a', 'b', '# c', '- d', '> e'), { maxLength: 8 }).map(
    (all) => `${all.join('\n\n')}\n`,
  );
  const all = (source: string): string[] => blocks(source).all.map((one) => one.text);
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(text, text, (was, now) => {
      // From the last one on, so that the places of the others stay
      const last = changes(was, now).reduceRight(
        (source, change) => takenBack(blocks(was), source, change),
        blocks(now),
      );
      expect(all(sourceOf(last))).toEqual(all(was));
    }),
  );
});
test('as much as there can be is found to be the same', () => {
  expect(samePlaces('a b c b d a b'.split(' '), 'b d c a b a'.split(' '))).toHaveLength(4);
  expect(samePlaces([], ['a'])).toEqual([]);
});
test('only the words that changed are marked, and none where all is new', () => {
  const [gone, come] = changedWords('We ship it on Monday.', 'We ship it on Friday.');
  expect(gone.map(({ text }) => text)).toEqual(['Monday']);
  expect(come.map(({ text }) => text)).toEqual(['Friday']);
  expect(changedWords('We ship it.', 'Nothing alike at all here')).toEqual([[], []]);
});
