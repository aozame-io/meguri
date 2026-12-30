/** Sums and conditions over the values of styles: what they are worth, how they are typed, and how a script says them. */
import { describe, expect, test } from 'bun:test';

import { StyleId, sure } from '../src/brands';
import {
  MOST_TERM,
  scriptOfTerm,
  stylesInTerm,
  termOfCheck,
  termShown,
  termTyped,
  treeOf,
  workedOut,
} from '../src/term';
import type { Worth } from '../src/trigger';

const VALUES: Readonly<Record<string, Worth>> = {
  count: 2,
  price: 1.5,
  hello: 'Hello',
  agreed: false,
  'a} b': 7,
};
const worthOf = (id: string): Worth | undefined => VALUES[id];
const worth = (term: string): Worth | undefined => workedOut(term, worthOf);

describe('what it is worth', () => {
  test.each([
    ['1 + 2 * 3', 7],
    ['(1 + 2) * 3', 9],
    ['10 - 4 - 3', 3],
    ['12 / 4 / 3', 1],
    ['-2 * -{count}', 4],
    ['- (1 + 1)', -2],
    ['0.1 + 0.2', 0.3],
    ['{count}*{price}+1', 4],
    ['{a%7D%20b}', 7],
    ['"a ""b"""', 'a "b"'],
    ['{hello} + ", " + {count}', 'Hello, 2'],
    ['1 + 1 + "x"', '2x'],
    ['{count} == 2', true],
    ['{count} != 2', false],
    ['{count} == "2"', false],
    ['1 < 2', true],
    ['2 <= 1', false],
    ['2 >= 2', true],
    ['not {agreed}', true],
    ['not {count} == 2', false],
    ['not not true', true],
    ['true or false and false', true],
    ['(true or false) and false', false],
    ['{count} > 1 and not {agreed}', true],
    ['0.1 + 0.2 == 0.3', true],
  ] as const)('%s', (term, value) => {
    expect(worth(term)).toBe(value);
  });
  test.each([
    '',
    ' ',
    '1 +',
    '* 2',
    '1 2',
    '(1',
    '1)',
    '()',
    '"open',
    'count',
    '{gone} + 1',
    '1 / 0',
    'true + 1',
    '"a" * 2',
    '"a" < "b"',
    '1 and true',
    'not 1',
    '-"a"',
    'nottrue',
    '1; 2',
    `${'('.repeat(MOST_TERM)}1`,
  ])('%p is worth nothing', (term) => {
    expect(worth(term)).toBeUndefined();
  });
});

describe('how it is typed', () => {
  const STYLES = [
    { id: 'a/1', name: 'count' },
    { id: 'b', name: 'count of all' },
    { id: 'c', name: '個数' },
    { id: 'd', name: 'and' },
    { id: 'e', name: 'x+y (z)' },
  ];
  test.each([
    ['count + 1', '{a%2F1} + 1'],
    ['count of all * 2', '{b} * 2'],
    ['{count of all} * 2', '{b} * 2'],
    ['counts', 'counts'],
    ['個数>3', '{c}>3'],
    ['個数 = 3', '{c} == 3'],
    ['個数 != 3 and 1 <= 2', '{c} != 3 and 1 <= 2'],
    ['{and} × 2 ÷ 3', '{d} * 2 / 3'],
    ['x+y (z) ≥ 1', '{e} >= 1'],
    ['"count = ×" + count', '"count = ×" + {a%2F1}'],
    ['{who}', '{who}'],
  ])('%s', (text, term) => {
    expect(termTyped(text, STYLES)).toBe(term);
  });
  test('it is shown with the names, so that it can be typed again', () => {
    const term = '{a%2F1} + {b} * {c} - {d} / {e} + "{b}" + {gone}';
    const shown = 'count + {count of all} * 個数 - {and} / {x+y (z)} + "{b}" + {gone}';
    expect(termShown(term, STYLES)).toBe(shown);
    expect(termTyped(shown, STYLES)).toBe(term);
    expect(termTyped('no names', [])).toBe('no names');
  });
  test('a comparison is one to go on from', () => {
    expect(termOfCheck({ style: sure(StyleId, 'a/1'), how: 'more', than: 3 })).toBe('{a%2F1} > 3');
    const said = termOfCheck({ style: sure(StyleId, 'hello'), how: 'isNot', than: 'a "b"' });
    expect(said).toBe('{hello} != "a ""b"""');
    expect(worth(said)).toBe(true);
  });
});

test('the styles in it are found, and not what only looks like one in a text', () => {
  expect(stylesInTerm('{count} + "{x}" + {a%7D%20b}')).toEqual([
    sure(StyleId, 'count'),
    sure(StyleId, 'a} b'),
  ]);
});

test('a script says the same', () => {
  const said = (term: string): string | undefined =>
    scriptOfTerm(term, (leaf) =>
      'worth' in leaf ? JSON.stringify(leaf.worth) : `s.${leaf.style}`,
    );
  expect(said('(1 + {count}) * 2')).toBe('(1 + s.count) * 2');
  expect(said('1 - (2 - 3)')).toBe('1 - (2 - 3)');
  expect(said('not {count} == 2 and ({agreed} or true)')).toBe(
    '!(s.count === 2) && (s.agreed || true)',
  );
  expect(said('"a" +')).toBeUndefined();
  // Whatever the term is, both come to the same
  const terms = [
    '1 - 2 * -(3 + 4) / 5',
    'not (1 < 2 and 2 < 1) or false',
    '1 - (2 - (3 - 4))',
    '- - 2 + 1',
    '8 / (4 / 2)',
  ];
  terms.forEach((term) => {
    // oxlint-disable-next-line no-new-func, typescript/no-implied-eval -- it is the script itself that is tried
    const run = new Function(`return ${said(term) ?? ''}`) as () => Worth;
    expect(run()).toBe(workedOut(treeOf(term), worthOf) ?? 'none');
  });
});
