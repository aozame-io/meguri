/** The numbers of an SVG: the text of a path, and the transforms. */
import { describe, expect, test } from 'bun:test';

import { pathText } from '../src/shapes/path';
import { matrixOf, putBy } from '../src/svg/matrix';
import { movesIn } from '../src/svg/pathData';

describe('the text of a path', () => {
  const read = (data: string): string => pathText(movesIn(data));
  test.each([
    ['M1 2L3 4H5V6Z', 'M1 2L3 4L5 4L5 6Z'],
    ['m1 2l3 4h5v6z', 'M1 2L4 6L9 6L9 12Z'],
    ['M0,0 10,10 20,0', 'M0 0L10 10L20 0'],
    ['m10 10 5 5 5-5', 'M10 10L15 15L20 10'],
    ['M.5.5-1-1', 'M0.5 0.5L-1 -1'],
    ['M1e1 0L2E+1 0', 'M10 0L20 0'],
    ['M0 0C1 2 3 4 5 6S9 8 10 10', 'M0 0C1 2 3 4 5 6C7 8 9 8 10 10'],
    ['M0 0S3 4 5 6', 'M0 0C0 0 3 4 5 6'],
    ['M0 0Q3 3 6 0T12 0', 'M0 0C2 2 4 2 6 0C8 -2 10 -2 12 0'],
    ['M0 0h10v10zl5 5', 'M0 0L10 0L10 10ZM0 0L5 5'],
    ['M0 0h10v10zm5 5h1', 'M0 0L10 0L10 10ZM5 5L6 5'],
  ])('%s', (data, expected) => {
    expect(read(data)).toBe(expected);
  });
  test('an arc, also with its signs written without spaces', () => {
    const [, first, second] = movesIn('M0 0A5 5 0 0 1 10 0');
    expect(second?.by === 'curve' ? second.to.y : 1).toBeCloseTo(0);
    // The way of a clock, from the left over the top
    expect(first?.by === 'curve' ? first.to.y : 0).toBeCloseTo(-5);
    expect(read('m0 0a5 5 0 0110 0')).toBe(read('M0 0A5 5 0 0 1 10 0'));
    expect(read('M0 0A0 5 0 0 1 10 0')).toBe('M0 0L10 0');
  });
  test('it goes up to the first mistake', () => {
    expect(read('L1 1M0 0')).toBe('');
    expect(read('M0 0L5 5L6')).toBe('M0 0L5 5');
    expect(read('M0 0L5 5 6 6 7')).toBe('M0 0L5 5L6 6');
    expect(read('')).toBe('');
  });
});

test('transforms go from the inner one to the outer one', () => {
  const put = (text: string) => {
    const { x, y } = putBy(matrixOf(text))({ x: 10, y: 0 });
    return [Math.round(x * 100) / 100 + 0, Math.round(y * 100) / 100 + 0];
  };
  expect(put('translate(5)')).toEqual([15, 0]);
  expect(put('translate(5, 6) scale(2)')).toEqual([25, 6]);
  expect(put('scale(2 3) translate(5 6)')).toEqual([30, 18]);
  expect(put('rotate(90)')).toEqual([0, 10]);
  expect(put('rotate(90 10 10)')).toEqual([20, 10]);
  expect(put('skewY(45)')).toEqual([10, 10]);
  expect(put('matrix(1 0 0 1 3 4)')).toEqual([13, 4]);
  expect(put('nonsense(3)')).toEqual([10, 0]);
});
