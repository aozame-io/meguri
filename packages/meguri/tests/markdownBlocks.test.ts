/** A text of Markdown in blocks: they are the text again, and a change leaves the others as they were. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, nat, property } from 'fast-check';
import { lexer } from 'marked';

import { added, blocksOf, joined, lexerOf, sourceOf, split, written } from '../src/markdownBlocks';

const read = lexerOf(lexer);
const blocks = (source: string) => blocksOf(source, read);
const textsOf = (source: string): string[] => blocks(source).all.map(({ text }) => text);

const PARTS = [
  '',
  '# A heading',
  'Words',
  '- one',
  '  - two',
  '1. first',
  '\tcode',
  '    code',
  '```js',
  '```',
  '~~~',
  '| a | b |',
  '| - | - |',
  '> said',
  '---',
  '===',
  '<div>',
  '</div>',
  '[a]: https://example.com/',
  'two spaces  ',
  '\u00A0',
  '\uFEFF',
];
const source = array(constantFrom(...PARTS), { maxLength: 14 }).map((lines) => lines.join('\n'));

test('each kind is a block of its own', () => {
  expect(textsOf('---\na: 1\n---\n\n# One\nTwo\nthree\n\n- a\n- b\n\n\n```\n\nc\n```\n')).toEqual([
    '---\na: 1\n---',
    '# One',
    'Two\nthree',
    '- a\n- b',
    '```\n\nc\n```',
  ]);
});
test('together they are the text again, whatever is written', () => {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(property(source, (text) => expect(sourceOf(blocks(text))).toBe(text)));
});
test('another text in one changes no other', () => {
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(source, nat(12), (text, at) => {
      const all = blocks(text);
      const old = all.all[at]?.text;
      if (old === undefined) return;
      const next = sourceOf(written(all, at, 'NEW'));
      const begin = next.indexOf('NEW');
      expect(next.slice(0, begin) + old + next.slice(begin + 3)).toBe(text);
    }),
  );
});

describe('a new one', () => {
  test('changes nothing until something is in it', () => {
    const all = blocks('# One\nTwo\n');
    expect(sourceOf(added(all, 0))).toBe('# One\nTwo\n');
    expect(sourceOf(added(all, 1))).toBe('# One\nTwo\n');
    expect(sourceOf(split(all, 1, ['Two', '']))).toBe('# One\nTwo\n');
  });
  test('stands apart from its neighbours', () => {
    const all = blocks('# One\nTwo\n');
    expect(sourceOf(added(all, 0, 'New'))).toBe('# One\n\nNew\n\nTwo\n');
    expect(sourceOf(added(all, 1, 'New'))).toBe('# One\nTwo\n\nNew\n');
    expect(sourceOf(added(all, -1, 'New'))).toBe('New\n\n# One\nTwo\n');
    expect(sourceOf(added(blocks(''), -1, 'New'))).toBe('New\n');
    expect(sourceOf(added(blocks('One'), 0, 'New'))).toBe('One\n\nNew');
  });
});
test('one that is emptied goes, with its empty lines', () => {
  expect(sourceOf(written(blocks('One\n\nTwo\n\n\nThree\n'), 1, ''))).toBe('One\n\nThree\n');
  expect(sourceOf(written(blocks('One\n\nTwo\n'), 1, ''))).toBe('One\n');
});
test('two can be made of one, and one of two', () => {
  const two = split(blocks('One two\n\nThree\n'), 0, ['One', 'two']);
  expect(sourceOf(two)).toBe('One\n\ntwo\n\nThree\n');
  const one = joined(two, 1);
  expect(one?.caret).toBe(3);
  expect(one && sourceOf(one.blocks)).toBe('Onetwo\n\nThree\n');
  expect(joined(two, 0)).toBeUndefined();
});
