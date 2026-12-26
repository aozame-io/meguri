/** What the layouts work on: boxes by their number, and which of them are joined. They know nothing of diagrams. */
import type { Box, Point } from '../canvas/geometry';

export type Size = Pick<Box, 'width' | 'height'>;
export type Graph = {
  readonly nodes: readonly Size[];
  /** From one node to another, by their numbers. */
  readonly edges: readonly (readonly [from: number, to: number])[];
  /** How far a flow puts its rows apart, where there is something to write beside the lines. */
  readonly between?: number | undefined;
  /** How far apart things stand that are beside each other, if not as far as they always do. */
  readonly gap?: number | undefined;
};
/** The middle of each node. Where the whole stands on the sheet is up to the caller. */
export type Places = Point[];

/** How far apart things stand that are beside each other. */
export const GAP = 40;

/** The nodes that each is joined with, whichever way the line goes. */
export function neighborsIn({ nodes, edges }: Graph): number[][] {
  const found: number[][] = nodes.map(() => []);
  edges.forEach(([from, to]) => {
    found[from]?.push(to);
    found[to]?.push(from);
  });
  return found;
}

/** The nodes in the order in which they are come to from the starts, and how many lines away each is. */
export function walkFrom(
  starts: readonly number[],
  next: readonly (readonly number[])[],
): { order: number[]; depth: Map<number, number>; before: Map<number, number> } {
  const depth = new Map(starts.map((start) => [start, 0]));
  const before = new Map<number, number>();
  const order = [...depth.keys()];
  // It grows while it is gone through
  // oxlint-disable-next-line no-restricted-syntax -- the list grows while it is gone through
  for (const node of order) {
    (next[node] ?? []).forEach((other) => {
      if (depth.has(other)) return;
      depth.set(other, (depth.get(node) ?? 0) + 1);
      before.set(other, node);
      order.push(other);
    });
  }
  return { order, depth, before };
}

/** The parts that no line joins, each with its nodes in their order. */
function partsOf(graph: Graph): number[][] {
  const next = neighborsIn(graph);
  const seen = new Set<number>();
  const parts: number[][] = [];
  graph.nodes.keys().forEach((node) => {
    if (seen.has(node)) return;
    const part = walkFrom([node], next).order.toSorted((a, b) => a - b);
    part.forEach((one) => {
      seen.add(one);
    });
    parts.push(part);
  });
  return parts;
}

function partOf({ nodes, edges, between, gap }: Graph, part: readonly number[]): Graph {
  const numbers = new Map(part.map((node, i) => [node, i]));
  return {
    nodes: part.flatMap((node) => nodes[node] ?? []),
    edges: edges.flatMap(([from, to]): [number, number][] => {
      const [a, b] = [numbers.get(from), numbers.get(to)];
      return a === undefined || b === undefined ? [] : [[a, b]];
    }),
    between,
    gap,
  };
}

/** Lays each part out by itself, and puts them in rows, so that all together is about as wide as a page. */
export function inParts(graph: Graph, layout: (part: Graph) => Places): Places {
  const { gap = GAP } = graph;
  const made = partsOf(graph).map((part) => {
    const places = layout(partOf(graph, part));
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    places.forEach(({ x, y }, i) => {
      const { width = 0, height = 0 } = graph.nodes[part[i] ?? -1] ?? {};
      left = Math.min(left, x - width / 2);
      right = Math.max(right, x + width / 2);
      top = Math.min(top, y - height / 2);
      bottom = Math.max(bottom, y + height / 2);
    });
    return { part, places, left, top, width: right - left, height: bottom - top };
  });
  const area = made.reduce((sum, { width, height }) => sum + (width + gap) * (height + gap), 0);
  const most = Math.max(...made.map(({ width }) => width), Math.sqrt(area) * 1.3);
  const all: Places = graph.nodes.map(() => ({ x: 0, y: 0 }));
  let [x, y, high] = [0, 0, 0];
  // The large ones first: the small ones fill the last rows
  made
    .toSorted((a, b) => b.part.length - a.part.length)
    .forEach((one) => {
      if (x > 0 && x + one.width > most) [x, y, high] = [0, y + high + gap, 0];
      one.part.forEach((node, i) => {
        const place = one.places[i];
        if (place !== undefined)
          all[node] = { x: place.x - one.left + x, y: place.y - one.top + y };
      });
      x += one.width + gap;
      high = Math.max(high, one.height);
    });
  return all;
}
