/** Trees, charts and mind maps: whatever the tree and the sizes, nothing lies on anything else. */
import { describe, expect, test } from 'bun:test';

import type { Graph, Places } from '../src/layout/graph';
import { chart, mindMap, treeDown, treeRight } from '../src/layout/trees';

/** Always the same numbers, so that a failure comes again. */
const dice = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
};
const randomTree = (seed: number, count: number, gap?: number): Graph => {
  const roll = dice(seed);
  return {
    nodes: Array.from({ length: count }, () => ({
      width: 20 + Math.round(roll() * 180),
      height: 20 + Math.round(roll() * 80),
    })),
    edges: Array.from({ length: count - 1 }, (_, i) => [Math.floor(roll() * (i + 1)), i + 1]),
    gap,
  };
};
const size = { width: 100, height: 40 };
const graphOf = (count: number, edges: Graph['edges'], gap?: number): Graph => ({
  nodes: Array.from({ length: count }, () => size),
  edges,
  gap,
});
/** The pairs that are nearer to each other than this. */
const tooNear = ({ nodes }: Graph, places: Places, gap: number): [number, number][] =>
  places.flatMap((a, i) =>
    places.slice(i + 1).flatMap((b, more): [number, number][] => {
      const j = i + 1 + more;
      const [one, other] = [nodes[i] ?? size, nodes[j] ?? size];
      const isApart =
        Math.abs(a.x - b.x) >= (one.width + other.width) / 2 + gap - 0.001 ||
        Math.abs(a.y - b.y) >= (one.height + other.height) / 2 + gap - 0.001;
      return isApart ? [] : [[i, j]];
    }),
  );
const LAYOUTS = { treeDown, treeRight, chart, mindMap } as const;
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

describe.each(['treeDown', 'treeRight', 'chart', 'mindMap'] as const)('%s', (name) => {
  test.each(SEEDS)('nothing lies on anything else, tree %d', (seed) => {
    const graph = randomTree(seed, 5 + seed * 3);
    const places = LAYOUTS[name](graph);
    expect(places).toHaveLength(graph.nodes.length);
    expect(places.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
    // What hangs in a chart is half as far apart
    expect(tooNear(graph, places, name === 'chart' ? 20 : 40)).toEqual([]);
  });
  test.each([0, 10, 120])('the room of %d between is kept', (gap) => {
    const graph = randomTree(7, 40, gap);
    expect(tooNear(graph, LAYOUTS[name](graph), name === 'chart' ? gap / 2 : gap)).toEqual([]);
  });
  test('circles, lines to oneself, several parts, one alone and none', () => {
    const odd = graphOf(8, [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 2],
      [0, 1],
      [3, 4],
      [5, 4],
      [6, 6],
    ]);
    expect(tooNear(odd, LAYOUTS[name](odd), name === 'chart' ? 20 : 40)).toEqual([]);
    expect(LAYOUTS[name](graphOf(1, []))).toHaveLength(1);
    expect(LAYOUTS[name](graphOf(0, []))).toEqual([]);
  });
  test('a very long one, and one with very many beside each other', () => {
    const long = graphOf(
      3000,
      Array.from({ length: 2999 }, (_, i) => [i, i + 1]),
    );
    const broad = graphOf(
      3000,
      Array.from({ length: 2999 }, (_, i) => [0, i + 1]),
    );
    [long, broad].forEach((graph) => {
      expect(
        new Set(LAYOUTS[name](graph).map(({ x, y }) => `${String(x)} ${String(y)}`)).size,
      ).toBe(3000);
    });
  });
});

test('each stands in the middle over the first and the last of its own, all of a row at one height', () => {
  SEEDS.forEach((seed) => {
    const graph = randomTree(seed, 30);
    const places = treeDown(graph);
    const topOf = (node: number): number =>
      Math.round((places[node]?.y ?? 0) - (graph.nodes[node]?.height ?? 0) / 2);
    graph.nodes.forEach((_, node) => {
      const own = graph.edges.flatMap(([from, to]) => (from === node ? [to] : []));
      const [first, last] = [places[own.at(0) ?? -1], places[own.at(-1) ?? -1]];
      if (first === undefined || last === undefined) return;
      expect(places[node]?.x).toBeCloseTo((first.x + last.x) / 2, 6);
      expect(new Set(own.map(topOf)).size).toBe(1);
      expect(topOf(own[0] ?? 0)).toBeGreaterThan(places[node]?.y ?? 0);
    });
  });
});

test('they stay in the order of their lines', () => {
  const places = treeDown(
    graphOf(4, [
      [0, 3],
      [0, 1],
      [0, 2],
    ]),
  );
  expect([3, 1, 2].map((node) => places[node]?.x)).toEqual([50, 190, 330]);
});

test('the last ones of a chart hang below what they come from, one under the other', () => {
  const places = chart(
    graphOf(6, [
      [0, 1],
      [0, 2],
      [1, 3],
      [1, 4],
      [1, 5],
    ]),
  );
  const hung = [3, 4, 5].map((node) => places[node]);
  expect(new Set(hung.map((place) => place?.x)).size).toBe(1);
  // Their left sides are to the right of the middle of the one above, where the line comes down
  expect((hung[0]?.x ?? 0) - size.width / 2).toBe((places[1]?.x ?? 0) + 20);
  expect((hung[1]?.y ?? 0) - (hung[0]?.y ?? 0)).toBe(60);
});

describe('a mind map', () => {
  test('goes to both sides of the first one, about as long on each', () => {
    const graph = graphOf(
      7,
      [1, 2, 3, 4, 5, 6].map((node) => [0, node] as const),
    );
    const places = mindMap(graph);
    const sideOf = (node: number): number =>
      Math.sign((places[node]?.x ?? 0) - (places[0]?.x ?? 0));
    expect([1, 2, 3, 4, 5, 6].map(sideOf)).toEqual([1, 1, 1, -1, -1, -1]);
    // The first one is in the middle of both sides
    expect(places[0]?.y).toBe(places[2]?.y);
    expect(places[0]?.y).toBe(places[5]?.y);
  });
  test('the sides of those of one row that are near the middle are in one line', () => {
    const graph: Graph = {
      nodes: [size, { width: 40, height: 40 }, { width: 200, height: 40 }, size, size],
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
      ],
    };
    const places = mindMap(graph);
    expect((places[1]?.x ?? 0) - 20).toBe((places[2]?.x ?? 0) - 100);
  });
});
