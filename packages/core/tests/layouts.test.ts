import { describe, expect, test } from 'bun:test';

import type { ThingId } from '../src/brands';
import type { Box } from '../src/canvas/geometry';
import {
  canBeLaidOut,
  laidOut,
  LAYOUT_SPACE,
  LAYOUTS,
  type LayoutName,
} from '../src/editor/layouts';
import { newLine, newShape } from '../src/file/fresh';
import { apart } from '../src/layout/apart';
import type { Graph } from '../src/layout/graph';
import { flowDown } from '../src/layout/layered';
import { organic } from '../src/layout/organic';
import { endAt, newDiagram, type Line, type Page, type Shape, type Thing } from '../src/model';
import { thingId } from './ids';

const size = { width: 100, height: 40 };
const shape = (id: ThingId, change: Partial<Shape> = {}): Shape => ({
  ...newShape('rectangle', thingId('1'), { x: 50, y: 70, ...size }),
  id,
  ...change,
});
const line = (from: string, to: string, change: Partial<Line> = {}): Line => ({
  ...newLine(thingId('1'), endAt(thingId(from)), endAt(thingId(to)), 'orthogonal'),
  id: thingId(`${from}${to}`),
  ...change,
});
function pageOf(...things: readonly Thing[]): Page {
  const [page] = newDiagram('One').pages;
  if (page === undefined) throw new Error('a new drawing has a page');
  return { ...page, things: [...page.things, ...things] };
}
const boxes = (page: Page, ...ids: string[]): Map<string, Box> =>
  new Map(
    page.things.flatMap((thing) =>
      thing.kind === 'shape' && ids.includes(thing.id) ? [[thing.id, thing.box]] : [],
    ),
  );
const find = (page: Page, id: string): Thing | undefined =>
  page.things.find((thing) => thing.id === id);

describe('laid out by the lines', () => {
  test('stands below what leads to it, in the middle of what follows', () => {
    const page = pageOf(
      shape(thingId('a')),
      shape(thingId('b')),
      shape(thingId('c')),
      line('a', 'b'),
      line('a', 'c'),
    );
    const after = boxes(laidOut(page, boxes(page, 'a', 'b', 'c'), 'down'), 'a', 'b', 'c');
    expect([...after.values()].map(({ x, y }) => [x, y])).toEqual([
      [120, 70],
      [50, 170],
      [190, 170],
    ]);
  });
  test('a line between two finds its way anew, and one within one of them stays', () => {
    const at = { x: 0, y: 0.5 };
    const bent = {
      via: [{ x: 5, y: 5 }],
      from: endAt(thingId('a'), at),
      to: endAt(thingId('inner'), at),
    };
    const page = pageOf(
      shape(thingId('a')),
      shape(thingId('box'), { container: true }),
      shape(thingId('inner'), { parent: thingId('box') }),
      line('a', 'inner', bent),
      line('inner', 'inner', { parent: thingId('box'), via: [{ x: 1, y: 2 }] }),
    );
    const after = laidOut(page, boxes(page, 'a', 'box'), 'right');
    expect(find(after, 'ainner')).toMatchObject({ via: [], to: { at: undefined } });
    expect(find(after, 'innerinner')).toBe(find(page, 'innerinner'));
    expect(find(after, 'inner')).toBe(find(page, 'inner'));
    expect(find(after, 'box')).toMatchObject({ box: { x: 210, y: 70 } });
  });
  test('what overlaps goes apart by the shorter way, and the rest stays', () => {
    const page = pageOf(
      shape(thingId('a')),
      shape(thingId('b'), { box: { x: 60, y: 100, ...size } }),
      shape(thingId('c'), { box: { x: 400, y: 70, ...size } }),
      line('a', 'b', { via: [{ x: 5, y: 5 }] }),
    );
    const after = laidOut(page, boxes(page, 'a', 'b', 'c'), 'apart');
    expect(boxes(after, 'a').get('a')).toMatchObject({ x: 50, y: 60 });
    expect(boxes(after, 'b').get('b')).toMatchObject({ x: 60, y: 110 });
    expect(find(after, 'c')).toBe(find(page, 'c'));
    expect(find(after, 'ab')).toBe(find(page, 'ab'));
  });
  describe('as a tree', () => {
    const family = (): Page =>
      pageOf(
        ...['a', 'b', 'c', 'd', 'e'].map((id) => shape(thingId(id))),
        line('a', 'b'),
        line('c', 'a', { via: [{ x: 1, y: 1 }] }),
        line('b', 'd'),
        line('b', 'e'),
      );
    const arrange = (name: LayoutName, space = LAYOUT_SPACE): Page => {
      const page = family();
      return laidOut(page, boxes(page, 'a', 'b', 'c', 'd', 'e'), name, space);
    };
    const endsOf = (page: Page, id: string): unknown => {
      const found = find(page, id);
      return found?.kind === 'line' ? [found.from.at, found.to.at, found.via.length] : undefined;
    };
    test('the lines go from side to side, also those that lead to what they come from', () => {
      const [top, bottom] = [
        { x: 0.5, y: 0 },
        { x: 0.5, y: 1 },
      ];
      const [left, right] = [
        { x: 0, y: 0.5 },
        { x: 1, y: 0.5 },
      ];
      expect(endsOf(arrange('tree'), 'ab')).toEqual([bottom, top, 0]);
      expect(endsOf(arrange('tree'), 'ca')).toEqual([bottom, top, 0]);
      expect(endsOf(arrange('tree', { gap: 40, isTurned: true }), 'ab')).toEqual([top, bottom, 0]);
      expect(endsOf(arrange('treeRight'), 'bd')).toEqual([right, left, 0]);
      expect(endsOf(arrange('treeRight', { gap: 40, isTurned: true }), 'bd')).toEqual([
        left,
        right,
        0,
      ]);
      // To what hangs in a chart they go from the side
      expect(endsOf(arrange('chart'), 'bd')).toEqual([bottom, left, 0]);
      expect(endsOf(arrange('chart'), 'be')).toEqual([bottom, left, 0]);
      expect(endsOf(arrange('chart'), 'ab')).toEqual([bottom, top, 0]);
    });
    test.each(['down', 'tree', 'chart', 'right', 'treeRight', 'mind'] as const)(
      '%s the other way round is its picture in a mirror',
      (name) => {
        const places = (isTurned: boolean): Box[] => [
          ...boxes(arrange(name, { gap: 30, isTurned }), 'a', 'b', 'c', 'd', 'e').values(),
        ];
        const [one, other] = [places(false), places(true)];
        const isDown = name === 'down' || name === 'tree' || name === 'chart';
        const sums = one.map(({ x, y }, i) =>
          isDown ? y + (other[i]?.y ?? 0) : x + (other[i]?.x ?? 0),
        );
        // On whole pixels, so half a one more or less
        expect(Math.max(...sums) - Math.min(...sums)).toBeLessThanOrEqual(1);
        expect(one).not.toEqual(other);
        // The corner of all stays where it is
        [one, other].forEach((all) => {
          expect(Math.min(...all.map(({ x }) => x))).toBe(50);
          expect(Math.min(...all.map(({ y }) => y))).toBe(70);
        });
      },
    );
    test('more room between puts them further apart, for every layout that moves them', () => {
      const wide = (name: LayoutName, gap: number): number => {
        const all = [
          ...boxes(arrange(name, { gap, isTurned: false }), 'a', 'b', 'c', 'd', 'e').values(),
        ];
        return Math.max(...all.map(({ x, y }) => x + y));
      };
      LAYOUTS.filter((name) => name !== 'lines').forEach((name) => {
        expect(wide(name, 100)).toBeGreaterThan(wide(name, 10));
      });
    });
    test('only the lines find new ways, and all else stays', () => {
      const [before, after] = [family(), arrange('lines')];
      expect(endsOf(after, 'ca')).toEqual([undefined, undefined, 0]);
      expect(boxes(after, 'a', 'b', 'c')).toEqual(boxes(before, 'a', 'b', 'c'));
    });
    test('a line to something inside of one is not in the middle of that', () => {
      const page = pageOf(
        shape(thingId('a')),
        shape(thingId('box'), { container: true }),
        shape(thingId('inner'), { parent: thingId('box') }),
        line('a', 'inner'),
      );
      expect(endsOf(laidOut(page, boxes(page, 'a', 'box'), 'tree'), 'ainner')).toEqual([
        { x: 0.5, y: 1 },
        undefined,
        0,
      ]);
    });
  });
  test('one alone stays, and so do lifelines and what is locked', () => {
    const page = pageOf(shape(thingId('a')));
    expect(laidOut(page, boxes(page, 'a'), 'down')).toBe(page);
    expect(canBeLaidOut(shape(thingId('a')))).toBe(true);
    expect(canBeLaidOut(shape(thingId('a'), { locked: true }))).toBe(false);
    expect(canBeLaidOut(shape(thingId('a'), { shape: 'umlLifeline' }))).toBe(false);
    expect(canBeLaidOut(line('a', 'b'))).toBe(false);
  });
});

describe('the layouts', () => {
  test('a flow has no lines across each other where there need not be any', () => {
    // Two rows, the lower one the wrong way round
    const graph: Graph = {
      nodes: Array.from({ length: 6 }, () => size),
      edges: [
        [0, 5],
        [1, 4],
        [2, 3],
        [0, 1],
        [0, 2],
      ],
    };
    const places = flowDown(graph);
    const joins = graph.edges.map(([a, b]) => [places[a], places[b]] as const);
    joins.forEach(([a, b]) => {
      joins.forEach(([c, d]) => {
        if (a?.y === c?.y && b?.y === d?.y)
          expect(((a?.x ?? 0) - (c?.x ?? 0)) * ((b?.x ?? 0) - (d?.x ?? 0))).toBeGreaterThanOrEqual(
            0,
          );
      });
    });
  });
  test('groups by their lines come out as groups', () => {
    const edges: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 0],
      [3, 4],
      [4, 5],
      [5, 3],
      [2, 3],
    ];
    const places = organic({ nodes: Array.from({ length: 6 }, () => size), edges });
    const away = (a: number, b: number): number =>
      Math.hypot(
        (places[a]?.x ?? 0) - (places[b]?.x ?? 0),
        (places[a]?.y ?? 0) - (places[b]?.y ?? 0),
      );
    expect(away(0, 1)).toBeLessThan(away(0, 4));
    expect(away(4, 5)).toBeLessThan(away(1, 5));
  });
  test('a crowd that finds no rest is put one below the other', () => {
    const sizes = Array.from({ length: 300 }, () => size);
    const places = apart(
      sizes,
      sizes.map((_, i) => ({ x: i % 7, y: i % 5 })),
      10,
    );
    places.forEach((a, i) => {
      places.slice(i + 1).forEach((b) => {
        expect(Math.abs(a.x - b.x) > 109.9 || Math.abs(a.y - b.y) > 49.9).toBe(true);
      });
    });
  });
});
