/** What the graphics card is told of a thing. The other side of it is `painter/src/reading.rs`, with its own tests. */
import { expect, test } from 'bun:test';

import { mark, type Mark } from '../src/canvas/marks';
import { shade, writeThing, type Flat } from '../src/painter/flat';
import { NotDrawnError } from '../src/painter/looks';
import type { Stamped } from '../src/painter/stamped';

function flat(of: Mark, isDark = false) {
  const to: Flat = { numbers: [], texts: [] };
  const stamps: Stamped[] = [];
  const stamp = (_: Mark, stamped: Stamped): number => stamps.push(stamped);
  writeThing(to, 7, of, { isDark, stamp });
  return { ...to, stamps };
}

test('a color is the one for the theme', () => {
  expect(shade('light-dark(#fff, #000)', false)).toBe('#fff');
  expect(shade('light-dark(rgb(1, 2, 3), rgb(4, 5, 6))', true)).toBe('rgb(4, 5, 6)');
  expect(shade('red', true)).toBe('red');
});
test('a form has its fill, and what the part around it says', () => {
  const { numbers, texts } = flat(
    mark('g', { fill: 'light-dark(#fff, #111)' }, [mark('path', { d: 'M0 0H9V9Z' })]),
    true,
  );
  // The number of the thing; a form, filled by the rule `nonzero`, with one color, wholly seen, and no line; the end
  expect(numbers).toEqual([7, 2, 0, 1, 1, 0, 0]);
  expect(texts).toEqual(['M0 0H9V9Z', '#111']);
});
test('what only a pointer finds is not told', () => {
  const { numbers, texts } = flat(mark('path', { d: 'M0 0H9', fill: 'none' }));
  expect([numbers, texts]).toEqual([[7, 0], []]);
});
test('a text is given to the browser, with the look of its letters', () => {
  const { stamps } = flat(
    mark('text', { x: 5, y: 9, fill: 'red' }, [mark('tspan', { 'font-weight': 700 }, ['One'])]),
  );
  expect(stamps).toMatchObject([
    {
      kind: 'text',
      x: 5,
      y: 9,
      pieces: [{ text: 'One', look: { fill: 'red', 'font-weight': '700' } }],
    },
  ]);
});
test.each([
  ['an attribute', mark('path', { d: 'M0 0', 'mix-blend-mode': 'multiply' })],
  ['an element', mark('foreignObject', {})],
  [
    'a picture from elsewhere',
    mark('image', { href: 'https://example.com/a.png', width: 9, height: 9 }),
  ],
  [
    'a filter',
    mark('g', {}, [
      mark('filter', { id: 'f' }, [mark('feTurbulence', {})]),
      mark('path', { d: 'M0 0H9', filter: 'url(#f)' }),
    ]),
  ],
])('%s that is not known here is left to the browser', (_, of) => {
  expect(() => flat(of)).toThrow(NotDrawnError);
});
