/**
 * Trees: each stands in the middle beside those that come from it, all as near together as they have room, whatever
 * is below them. A tree is laid out from the top down; the other ways are the same with its sides changed.
 */
import { GAP, inParts, neighborsIn, walkFrom, type Graph, type Places, type Size } from './graph';
import { rootOf } from './round';

type Tree = {
  readonly root: number;
  /** Those that come from each. */
  readonly next: readonly (readonly number[])[];
  /** From the root on, each after the one that it comes from. */
  readonly order: readonly number[];
};
function treeOf(graph: Graph): Tree {
  const root = rootOf(graph);
  const { order, before } = walkFrom([root], neighborsIn(graph));
  const next: number[][] = graph.nodes.map(() => []);
  order.forEach((node) => {
    const parent = before.get(node);
    if (parent !== undefined) next[parent]?.push(node);
  });
  return { root, next, order };
}

/** How far a tree reaches to both sides of its root, for the root and each row below it. */
type Outline = { readonly left: number[]; readonly right: number[] };
type Room = { readonly nodes: readonly Size[]; readonly gap: number; readonly isHung: boolean };
const NOTHING: Size = { width: 0, height: 0 };

/** Whether what comes from a node hangs below it one under the other, as the last ones of a chart do. */
const hangsAll = ({ root, next }: Tree, node: number): boolean =>
  node !== root &&
  (next[node]?.length ?? 0) > 1 &&
  (next[node] ?? []).every((child) => next[child]?.length === 0);

/** Puts trees beside each other, and says where the root of each stands from the middle of the first and the last. */
function besides(outlines: readonly Outline[], gap: number): { at: number[]; whole: Outline } {
  const whole: Outline = { left: [], right: [] };
  const at = outlines.map((own, i) => {
    const by =
      i === 0
        ? 0
        : Math.max(
            ...own.left.flatMap((left, row) => {
              const end = whole.right[row];
              return end === undefined ? [] : [end + gap - left];
            }),
          );
    own.left.forEach((left, row) => {
      whole.left[row] = Math.min(whole.left[row] ?? Infinity, left + by);
      whole.right[row] = Math.max(whole.right[row] ?? -Infinity, (own.right[row] ?? 0) + by);
    });
    return by;
  });
  const center = ((at[0] ?? 0) + (at.at(-1) ?? 0)) / 2;
  return {
    at: at.map((one) => one - center),
    whole: {
      left: whole.left.map((one) => one - center),
      right: whole.right.map((one) => one - center),
    },
  };
}

/** The middles of the nodes of a tree. The root stands at the beginning of both axes. */
function placed(tree: Tree, { nodes, gap, isHung }: Room): Places {
  const { root, next, order } = tree;
  const sizeOf = (node: number): Size => nodes[node] ?? NOTHING;
  const row = new Map([[root, 0]]);
  const high: number[] = [];
  const hung = new Set(isHung ? order.filter((node) => hangsAll(tree, node)) : []);
  order.forEach((node) => {
    const own = row.get(node) ?? 0;
    high[own] = Math.max(high[own] ?? 0, sizeOf(node).height);
    const children = next[node] ?? [];
    children.forEach((child) => {
      row.set(child, own + 1);
    });
    // Of those that hang only the first is in a row
    if (hung.has(node)) high[own + 1] = Math.max(high[own + 1] ?? 0, 0);
  });
  const tops: number[] = [];
  high.forEach((own, i) => {
    tops[i] = i === 0 ? -own / 2 : (tops[i - 1] ?? 0) + (high[i - 1] ?? 0) + gap * 1.5;
  });

  /** Where each stands from the one it comes from. */
  const from = new Map<number, number>();
  const outlines = new Map<number, Outline>();
  order.toReversed().forEach((node) => {
    const children = next[node] ?? [];
    const half = sizeOf(node).width / 2;
    if (hung.has(node)) {
      const wide = Math.max(...children.map((child) => sizeOf(child).width));
      children.forEach((child) => {
        from.set(child, gap / 2 + sizeOf(child).width / 2);
      });
      // They go down past the rows below, where nothing else may be
      const rows = high.slice((row.get(node) ?? 0) + 1);
      outlines.set(node, {
        left: [-half, ...rows.map(() => 0)],
        right: [half, ...rows.map(() => gap / 2 + wide)],
      });
      return;
    }
    const { at, whole } = besides(
      children.flatMap((child) => outlines.get(child) ?? []),
      gap,
    );
    children.forEach((child, i) => {
      from.set(child, at[i] ?? 0);
      outlines.delete(child);
    });
    outlines.set(node, { left: [-half, ...whole.left], right: [half, ...whole.right] });
  });

  const places: Places = nodes.map(() => ({ x: 0, y: 0 }));
  order.forEach((node) => {
    const own = places[node] ?? { x: 0, y: 0 };
    let below = tops[(row.get(node) ?? 0) + 1] ?? 0;
    (next[node] ?? []).forEach((child) => {
      const { height } = sizeOf(child);
      places[child] = { x: own.x + (from.get(child) ?? 0), y: below + height / 2 };
      if (hung.has(node)) below += height + gap / 2;
    });
  });
  return places;
}

const lying = (nodes: readonly Size[]): Size[] =>
  nodes.map(({ width, height }) => ({ width: height, height: width }));
const swapped = (places: Places): Places => places.map(({ x, y }) => ({ x: y, y: x }));
const down =
  (isHung: boolean) =>
  (part: Graph): Places =>
    placed(treeOf(part), { nodes: part.nodes, gap: part.gap ?? GAP, isHung });

/** Everything below what it comes from. */
export const treeDown = (graph: Graph): Places => inParts(graph, down(false));
/** The same, where the last ones hang below what they come from, one under the other. */
export const chart = (graph: Graph): Places => inParts(graph, down(true));
/** The same, from the left to the right. */
export const treeRight = (graph: Graph): Places =>
  swapped(treeDown({ ...graph, nodes: lying(graph.nodes) }));

/** How many of the first ones go to the right, so that both sides are about as long. */
function halfOf(rooms: readonly number[]): number {
  const all = rooms.reduce((sum, room) => sum + room, 0);
  let [best, least, sum] = [rooms.length, Infinity, 0];
  rooms.forEach((room, i) => {
    sum += room;
    const apart = Math.abs(all - 2 * sum);
    if (apart < least) [best, least] = [i + 1, apart];
  });
  return best;
}

/** What comes from the root on the right of it, and then what is on its left. The root stands at the beginning of both axes. */
export function onBothSides(
  nodes: readonly Size[],
  { root, next }: Pick<Tree, 'root' | 'next'>,
  sides: readonly [right: readonly number[], left: readonly number[]],
  gap: number,
): Places {
  const all: Places = nodes.map(() => ({ x: 0, y: 0 }));
  sides.forEach((own, side) => {
    const branches = next.with(root, own);
    const { order } = walkFrom([root], branches);
    const places = placed(
      { root, next: branches, order },
      { nodes: lying(nodes), gap, isHung: false },
    );
    order.forEach((node) => {
      const { x, y } = places[node] ?? { x: 0, y: 0 };
      all[node] = { x: side === 0 ? y : 0 - y, y: x };
    });
  });
  return all;
}

/** The first one in the middle, and what comes from it on both sides. */
export const mindMap = (graph: Graph): Places =>
  inParts(graph, (part) => {
    const tree = treeOf(part);
    const gap = part.gap ?? GAP;
    const { root, next, order } = tree;
    /** How much of a side each takes with all that comes from it. */
    const rooms = new Map<number, number>();
    order.toReversed().forEach((node) => {
      const inner = (next[node] ?? []).reduce((sum, child) => sum + (rooms.get(child) ?? 0), 0);
      rooms.set(node, Math.max((part.nodes[node]?.height ?? 0) + gap, inner));
    });
    const first = next[root] ?? [];
    const half = halfOf(first.map((node) => rooms.get(node) ?? 0));
    return onBothSides(part.nodes, tree, [first.slice(0, half), first.slice(half)], gap);
  });
