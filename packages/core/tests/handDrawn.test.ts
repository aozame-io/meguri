/** What a hand draws: how far it goes beside the form, and how it fills one. */
import { describe, expect, test } from 'bun:test';

import { mark, type Mark } from '../src/canvas/marks';
import { chanceOf, joined, rough, spots, type Hand } from '../src/draw/rough';
import { sketched } from '../src/draw/sketch';
import type { Sketch } from '../src/model';
import { box } from '../src/shapes/form';
import { ellipse, flattened, open, pathText, type Path } from '../src/shapes/path';

const steady: Hand = { chance: () => 0.5, jiggle: 0 };
const shaking = (jiggle: number, id = 'a'): Hand => ({ chance: chanceOf(id), jiggle });

describe('an edge', () => {
  test('is the form itself for a hand that does not shake, drawn twice', () => {
    const side = (x1: number, y1: number, x2: number, y2: number, to: string): string =>
      `C${x1} ${y1} ${x2} ${y2} ${to}`;
    const around = [
      'M0 0',
      side(30, 0, 60, 0, '90 0'),
      side(90, 20, 90, 40, '90 60'),
      side(60, 60, 30, 60, '0 60'),
      side(0, 40, 0, 20, '0 0'),
    ].join('');
    expect(pathText(rough(box(90, 60), steady))).toBe(around + around);
    // A curve stays one
    const round = pathText(ellipse(0, 0, 90, 60)).replace('Z', '');
    expect(pathText(rough(ellipse(0, 0, 90, 60), steady))).toBe(round + round);
  });
  test('without a length is not drawn', () => {
    expect(pathText(rough(open([5, 5], [5, 5], [5, 25]), steady))).toBe(
      'M5 5C5 11.67 5 18.33 5 25'.repeat(2),
    );
  });
  test('is left a little, to all sides, and by more the more the hand shakes', () => {
    const offs = (path: Path, jiggle: number, id: string): number[] => {
      const [still, moved] = [steady, shaking(jiggle, id)].map((hand) =>
        flattened(rough(path, hand)),
      );
      return (moved ?? []).flatMap(({ x, y }, i) => [
        x - (still?.[i]?.x ?? Number.NaN),
        y - (still?.[i]?.y ?? Number.NaN),
      ]);
    };
    const all = Array.from({ length: 40 }, (_, i) => offs(box(200, 100), 1, `shape ${i}`)).flat();
    const [least, most] = [Math.min(...all), Math.max(...all)];
    // An end by 0.9 at most, and what lies between two of them by 1.6 more
    expect(most).toBeGreaterThan(0.8);
    expect(most).toBeLessThan(2.5);
    expect(least).toBeLessThan(-0.8);
    expect(least).toBeGreaterThan(-2.5);
    expect(Math.abs(all.reduce((sum, one) => sum + one, 0) / all.length)).toBeLessThan(0.05);
    const [once, twice] = [1, 2].map((jiggle) => offs(ellipse(0, 0, 200, 100), jiggle, 'a'));
    expect(twice?.length).toBeGreaterThan(100);
    twice?.forEach((off, i) => {
      expect(off).toBeCloseTo(2 * (once?.[i] ?? Number.NaN), 6);
    });
    // The hand shakes less on a short way
    expect(Math.max(...offs(box(10, 10), 1, 'a').map(Math.abs))).toBeLessThan(0.8);
  });
});

test('chance is the same for the same id, another one for another, and spread from 0 to 1', () => {
  const some = (id: string): number[] => {
    const chance = chanceOf(id);
    return Array.from({ length: 1000 }, () => chance());
  };
  expect(some('one')).toEqual(some('one'));
  expect(some('one')).not.toEqual(some('two'));
  const numbers = some('one');
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.min(...numbers)).toBeLessThan(0.01);
  expect(Math.max(...numbers)).toBeLessThan(1);
  expect(Math.max(...numbers)).toBeGreaterThan(0.99);
});

const PAPER = { d: 'M0 0L100 0L100 40L0 40Z', fill: '#ffee00', stroke: '#112233' };
const drawn = (
  sketch: Partial<Sketch>,
  attrs: Mark['attrs'] = {},
  { wide = 1, live = false } = {},
): Mark[] =>
  sketched([mark('path', { ...PAPER, ...attrs })], {
    sketch: { fill: 'hachure', jiggle: 0, angle: 0, gap: 10, ...sketch },
    wide,
    id: 'a',
    live,
  });
/** The straight pieces of a path, whose curves are straight for a hand that does not shake. */
const pieces = (sketch: Partial<Sketch>): string[] =>
  [
    ...String(drawn(sketch)[0]?.attrs['d']).matchAll(
      /(?<=M)(?<from>[^CL]+)(?:C\S+ \S+ \S+ \S+ |L)(?<to>[^CLM]+)/gu,
    ),
  ].map(({ groups }) => `${groups?.['from']} to ${groups?.['to']}`);

describe('the filling', () => {
  const rowsAt = [5, 15, 25, 35].map((y) => `0 ${y} to 100 ${y}`);
  test('is lines side by side, half a gap from the edge', () => {
    expect(pieces({})).toEqual(rowsAt);
  });
  test('is lines both ways', () => {
    const found = pieces({ fill: 'cross-hatch' });
    expect(found.slice(0, 4)).toEqual(rowsAt);
    expect(found.slice(4)).toEqual(
      Array.from({ length: 10 }, (_, i) => `${95 - i * 10} 0 to ${95 - i * 10} 40`),
    );
  });
  test('is one line to and fro, from the end of each to the start of the next', () => {
    const [a, b] = [
      { x: 0, y: 0 },
      { x: 9, y: 0 },
    ];
    const [c, d] = [
      { x: 0, y: 5 },
      { x: 9, y: 5 },
    ];
    expect(joined([[[a, b]], [[c, d]]])).toEqual([
      [a, b],
      [b, c],
      [c, d],
    ]);
    // Where a row has another number of pieces the pen is lifted
    expect(
      joined([
        [[a, b]],
        [
          [c, d],
          [d, c],
        ],
      ]),
    ).toHaveLength(3);
    expect(pieces({ fill: 'zigzag' })).toHaveLength(7);
  });
  test('is dashes as long as the gaps between them', () => {
    const found = pieces({ fill: 'dashed' });
    expect(found.slice(0, 5)).toEqual([0, 20, 40, 60, 80].map((x) => `${x} 5 to ${x + 10} 5`));
  });
  test('is dots, with a gap between them each way', () => {
    const found = pieces({ fill: 'dots' });
    expect(found).toHaveLength(44);
    expect(found.slice(0, 3)).toEqual(['0 5 to 0 5', '10 5 to 10 5', '20 5 to 20 5']);
    expect(found.at(-1)).toBe('100 35 to 100 35');
  });
  test('is lines that go up and down', () => {
    const [first = ''] = String(drawn({ fill: 'zigzag-line' })[0]?.attrs['d']).split(/(?=M)/u);
    const up = Array.from({ length: 11 }, (_, i) => `${i * 10} ${i % 2 === 0 ? 5 : 10}`);
    expect(first).toBe(`M${up.join('L')}`);
  });
  test('does not grow without end', () => {
    const many = pieces({ fill: 'dots', gap: 0.5 });
    expect(many.length).toBeGreaterThan(8000);
    expect(many.length).toBeLessThan(13_000);
  });
  test('stands in the middle of its line when it does not come out even', () => {
    const line = [
      { x: 0, y: 0 },
      { x: 25, y: 0 },
    ] as const;
    expect(spots(line, 10).map(({ x }) => x)).toEqual([2.5, 12.5, 22.5]);
    const down = [
      { x: 7, y: 10 },
      { x: 7, y: 35 },
    ] as const;
    expect(spots(down, 10)).toEqual([12.5, 22.5, 32.5].map((y) => ({ x: 7, y })));
    expect(spots([line[0], line[0]], 10)).toEqual([{ x: 0, y: 0 }]);
  });
  test('goes by the width of the edge where nothing is said', () => {
    const look = (sketch: Partial<Sketch>, wide: number): unknown[] => {
      const [filling] = drawn({ gap: undefined, ...sketch }, {}, { wide });
      const from = [...String(filling?.attrs['d']).matchAll(/M\S+ (?<y>[\d.]+)/gu)];
      return [from[0]?.groups?.['y'], filling?.attrs['stroke-width']];
    };
    // Four times as wide from line to line, and half as wide each
    expect(look({}, 1)).toEqual(['2', 0.5]);
    expect(look({}, 3)).toEqual(['6', 1.5]);
    expect(look({}, 0)).toEqual(['2', 0.5]);
    expect(look({ weight: 4, gap: 8 }, 3)).toEqual(['4', 4]);
    expect(look({ weight: 0, gap: 0 }, 3)).toEqual(['0.25', 0.1]);
    expect(look({ weight: 2, gap: 8, fill: 'dots' }, 3)).toEqual(['4', 5]);
  });
});

describe('the marks', () => {
  test('are the filling in the color of the inside, and the edge over it', () => {
    const [filling, edge, ...others] = drawn(
      {},
      { 'fill-opacity': 0.4, transform: 'translate(1 2)' },
    );
    expect(others).toEqual([]);
    expect(filling?.attrs).toMatchObject({
      fill: 'none',
      stroke: '#ffee00',
      'stroke-opacity': 0.4,
      transform: 'translate(1 2)',
      'stroke-linecap': 'round',
    });
    expect(edge?.attrs).toMatchObject({ fill: 'none', stroke: '#112233' });
  });
  test('have an inside that is only painted, where that is asked for or has the color of the edge', () => {
    [drawn({ fill: 'solid' }), drawn({}, { fill: PAPER.stroke })].forEach(([inside]) => {
      expect(inside?.attrs['d']).toBe(PAPER.d);
      expect(inside?.attrs['stroke']).toBeUndefined();
    });
  });
  test('leave out what the form does not have', () => {
    expect(drawn({}, { fill: 'none' }).map(({ attrs }) => attrs['stroke'])).toEqual(['#112233']);
    expect(drawn({}, { stroke: 'none' }).map(({ attrs }) => attrs['stroke'])).toEqual(['#ffee00']);
    // What is only there to be hit stays as it is, and so does what is no path
    const hit = mark('path', { ...PAPER, stroke: 'transparent' });
    const text = mark('text', {}, ['Hi']);
    const paint = { sketch: { fill: 'dots' }, wide: 1, id: 'a', live: true } as const;
    expect(sketched([hit, text], paint)).toEqual([hit, text]);
  });
  test('are hit in all of the form, not only where the hand drew', () => {
    const hits = { 'pointer-events': 'all' };
    const [inside, ...rest] = drawn({}, hits, { live: true });
    expect(inside?.attrs).toEqual({ d: PAPER.d, fill: 'transparent', 'pointer-events': 'all' });
    expect(rest.map(({ attrs }) => attrs['pointer-events'])).toEqual([undefined, undefined]);
    expect(drawn({}, hits)).toHaveLength(2);
  });
});
