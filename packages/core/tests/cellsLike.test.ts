/** Sums as other spreadsheets work them out, and the conditions with `*` and `?` in them. */
import { expect, test } from 'bun:test';

import { worthsOf } from '../src/cells/worth';
import { OFFICE_CELLS, OFFICE_SUMS } from './officeSums';

const said = (cells: readonly (readonly string[])[], sum: string): string =>
  worthsOf({ rows: [...cells, [sum]] }).shown(cells.length, 0);

test.each(OFFICE_SUMS)('%s is what LibreOffice makes of it', (sum, result) => {
  const own = said(OFFICE_CELLS, sum)
    .replace(/^TRUE$/u, '1')
    .replace(/^FALSE$/u, '0');
  // Each writes what is wrong in its own way
  if (/^(?:#|Err)/u.test(result)) expect(own).toStartWith('#');
  else if (Number.isNaN(Number(result)) || result === '') expect(own).toBe(result);
  else expect(Number(own)).toBeCloseTo(Number(result), 6);
});

const NAMES = ['tea', 'Teapot', 'green tea', '5*3', 'a.b', '12', '', '=1=1', 'ｔｅａ'];
const count = (condition: string): string => said([NAMES, ['']], `=COUNTIF(A1:I1,"${condition}")`);
test('`*` stands for any letters, and `?` for one', () => {
  expect(['tea*', '*tea', '*tea*', 't?a', '?', '*e*a*', '<>*tea*'].map(count)).toEqual([
    '3',
    '3',
    '4',
    '2',
    '0',
    '4',
    '5',
  ]);
  // Behind `~` they are signs like others, and so is all else that a computer may take for one
  expect(['*~**', '5~*3', '~?', 'a?b', 'a.*', '.*', '(*', '='].map(count)).toEqual([
    '1',
    '1',
    '0',
    '1',
    '1',
    '0',
    '0',
    '1',
  ]);
  expect(count('TRUE')).toBe('1');
});
test('many `*` do not take long', () => {
  const long = 'a'.repeat(20_000);
  const start = performance.now();
  expect(said([[long]], `=COUNTIF(A1:A1,"${'*a'.repeat(400)}b")`)).toBe('0');
  expect(performance.now() - start).toBeLessThan(2000);
});
