/** What the keys and the buttons do with the text of a block of Markdown. */
import { describe, expect, test } from 'bun:test';

import {
  entered,
  indented,
  linked,
  marked,
  placeIn,
  ticked,
  turnedInto,
  type BlockKind,
  type Field,
} from '../src/writing';

/** `^` is the caret, and two of them what is chosen. */
const field = (told: string): Field => {
  const [before = '', middle, after] = told.split('^');
  return after === undefined
    ? { text: before + (middle ?? ''), start: before.length, end: before.length }
    : {
        text: before + (middle ?? '') + after,
        start: before.length,
        end: before.length + (middle ?? '').length,
      };
};
const told = (of: Field | undefined): string | undefined =>
  of &&
  (of.start === of.end
    ? `${of.text.slice(0, of.start)}^${of.text.slice(of.end)}`
    : `${of.text.slice(0, of.start)}^${of.text.slice(of.start, of.end)}^${of.text.slice(of.end)}`);

describe('Enter', () => {
  const after = (text: string) => {
    const next = entered(field(text));
    return next && ('parts' in next ? next.parts : told(next.field));
  };
  test('makes two paragraphs of one', () => {
    expect(after('One ^two')).toEqual(['One', 'two']);
    expect(after('# One^')).toEqual(['# One', '']);
  });
  test('goes on with a list', () => {
    expect(after('- one^')).toBe('- one\n- ^');
    expect(after('- a\n  9. one^\n- b')).toBe('- a\n  9. one\n  10. ^\n- b');
    expect(after('- [x] one^')).toBe('- [x] one\n- [ ] ^');
    expect(after('> one^')).toBe('> one\n> ^');
  });
  test('ends it at an item with nothing in it', () => {
    expect(after('- one\n- ^')).toEqual(['- one', '']);
    expect(after('- ^')).toEqual(['', '']);
    expect(after('- one\n- ^\n- two')).toEqual(['- one', '- two']);
  });
  test('closes a code block that was only just begun, and is a line within one', () => {
    expect(after('```js^')).toBe('```js\n^\n```');
    expect(after('```js\na^\n```')).toBeUndefined();
    expect(after('| a |^')).toBeUndefined();
  });
});
test('Tab moves an item in and out', () => {
  expect(told(indented(field('- a\n- b^'), 1))).toBe('- a\n  - b^');
  expect(told(indented(field('- a\n  - b^'), -1))).toBe('- a\n- b^');
  expect(told(indented(field('1. a^'), 1))).toBe('   1. a^');
  expect(indented(field('Words^'), 1)).toBeUndefined();
});
test('marks come, and go again', () => {
  expect(told(marked(field('a ^b^ c'), '**'))).toBe('a **^b^** c');
  expect(told(marked(field('a **^b^** c'), '**'))).toBe('a ^b^ c');
  expect(told(marked(field('a **^b^** c'), '*'))).toBe('a ***^b^*** c');
  expect(told(marked(field('a ***^b^*** c'), '*'))).toBe('a **^b^** c');
});
test('a link waits for its address, or for its words', () => {
  expect(told(linked(field('see ^this^.')))).toBe('see [this](^https://^).');
  expect(told(linked(field('^https://a.example/^')))).toBe('[^](https://a.example/)');
});
test.each<[BlockKind, string]>([
  ['text', 'One\ntwo^'],
  ['heading2', '## One two^'],
  ['bullets', '- One\n- two^'],
  ['numbers', '1. One\n2. two^'],
  ['checks', '- [ ] One\n- [ ] two^'],
  ['quote', '> One\n> two^'],
])('a list becomes %s', (kind, next) => {
  expect(told(turnedInto(field('- One\n- two^'), kind))).toBe(next);
});
test('code stays code', () => {
  expect(turnedInto(field('```\n- a^\n```'), 'text').text).toBe('```\n- a\n```');
});
test('a place in what is read is found in what is written', () => {
  expect(placeIn('It is **so** [here](x).', 'It is so h')).toBe('It is **so** [h'.length);
  expect(placeIn('# 見出し', '見出')).toBe('# 見出'.length);
  expect(placeIn('- a', '')).toBe(0);
});
test('one box of a list is ticked, and no other', () => {
  const text = '- [ ] a [ ] b\n  1. [x] c\n- d';
  expect(ticked(text, 0)).toBe('- [x] a [ ] b\n  1. [x] c\n- d');
  expect(ticked(text, 1)).toBe('- [ ] a [ ] b\n  1. [ ] c\n- d');
});
