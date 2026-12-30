/** JSON of other programs: what is not as we know it says nothing, and nothing in it brings anything down. */
import { describe, expect, test } from 'bun:test';

import { storySize } from '../src/catalog/storySize';
import { jsonIn, listIn, numberIn, rawIn, rawsIn, textIn, wordIn } from '../src/loose';
import { MOST } from '../src/outside';

const ODD = [undefined, null, 7, Number.NaN, 'a', '', true, [], [1], { a: 1 }];

describe('a value of any kind', () => {
  test('is only taken for what it is', () => {
    expect(ODD.filter((one) => Object.keys(rawIn(one)).length > 0)).toEqual([{ a: 1 }]);
    expect(ODD.flatMap((one) => textIn(one) ?? [])).toEqual(['a', '']);
    expect(ODD.flatMap((one) => wordIn(one) ?? [])).toEqual(['7', 'a', '']);
    expect(ODD.flatMap((one) => listIn(one) ?? [])).toEqual([1]);
    expect(rawsIn([1, {}, null, { a: 1 }])).toEqual([{}, { a: 1 }]);
  });
  test('is a number also when it is written as a text, and never one without an end', () => {
    expect([' 12.5', 3, '', 'x', '1e999', Infinity, null].map((one) => numberIn(one, -1))).toEqual([
      12.5, 3, -1, -1, -1, -1, -1,
    ]);
    expect(numberIn(MOST.number * 4, -1)).toBe(-1);
  });
  test('a text that is no JSON says nothing', () => {
    expect([jsonIn('{"a":1}'), jsonIn('{'), jsonIn(undefined)]).toEqual([
      { a: 1 },
      undefined,
      undefined,
    ]);
  });
});

test('a message of any window that is not about a size is none', () => {
  const told = { width: 100.2, height: 1e9 };
  expect(storySize({ type: 'soroe/story-size', ...told })).toEqual({ width: 101, height: 4000 });
  expect(storySize(JSON.stringify({ context: 'iframe.resize', ...told }))).toBeDefined();
  const others = [
    ...ODD,
    '{',
    '{"width":1,"height":1}',
    { type: 'soroe/story-size', width: Number.NaN, height: 1 },
    JSON.stringify({ context: 'iframe.resize', ...told, more: 'a'.repeat(20_000) }),
  ];
  expect(others.filter((one) => storySize(one) !== undefined)).toEqual([]);
});
