/** Edits that find places for many things at once, by what joins them. */
import type { ThingId } from '../brands';
import { add, boxAround, middle, minus, turned, type Box, type Point } from '../canvas/geometry';
import { canCalculate } from '../engine/engine';
import { apart } from '../layout/apart';
import type { Graph, Places } from '../layout/graph';
import { flowDown, flowRight } from '../layout/layered';
import { neat } from '../layout/neat';
import { organic } from '../layout/organic';
import { circle, radial } from '../layout/round';
import { chart, mindMap, treeDown, treeRight } from '../layout/trees';
import type { End, Line, Page, Thing } from '../model';
import { ORDERS, type OrderName } from '../ordering';
import { around, familyOf, type Family } from '../shapes/place';
import { ROW } from '../shapes/tables';
import { movedLine, patched, turnAround } from './edits';
import { treeEnds } from './treeEnds';

export const LAYOUTS = [...ORDERS, 'neat', 'apart', 'lines'] as const;
export type LayoutName = (typeof LAYOUTS)[number];
/** Without WebAssembly there is nothing that finds the groups. */
export const layoutsHere = (): readonly LayoutName[] =>
  LAYOUTS.filter((name) => name !== 'organic' || canCalculate());
export type LayoutSpace = {
  /** How far apart things stand that are beside each other. */
  readonly gap: number;
  /** Whether what goes down goes up, and what goes to the right to the left. */
  readonly isTurned: boolean;
};
export const LAYOUT_SPACE: LayoutSpace = { gap: 40, isTurned: false };

const FINDERS: Readonly<Record<OrderName, (graph: Graph) => Places>> = {
  down: flowDown,
  right: flowRight,
  tree: treeDown,
  treeRight,
  chart,
  mind: mindMap,
  radial,
  circle,
  organic,
};
/** Things that lay on each other are only so much of the usual room apart. */
const APART = 0.25;
/** What stands well already stays as close as it is. */
const NEAR = 0.5;
/** Whether a layout has a way to go, and which. */
const AXES: Partial<Readonly<Record<LayoutName, 'x' | 'y'>>> = {
  down: 'y',
  tree: 'y',
  chart: 'y',
  right: 'x',
  treeRight: 'x',
  mind: 'x',
};

/** Which of the nodes an end is at: itself, or something that lies in it. */
function nodeAt(family: Family, nodes: ReadonlyMap<string, number>, { thing }: End) {
  const at = thing === undefined ? undefined : family.byId.get(thing);
  if (at === undefined) return undefined;
  return [at, ...around(family, at)]
    .map((one) => nodes.get(one.id))
    .find((node) => node !== undefined);
}

/** The lines from one of these, or something in it, to another of them. */
export function linesAt(page: Page, boxes: ReadonlyMap<string, Box>): ReadonlySet<ThingId> {
  const family = familyOf(page.things);
  const nodes = new Map([...boxes.keys()].map((id, i) => [id, i]));
  const isJoining = (line: Line): boolean =>
    [line.from, line.to].every((end) => nodeAt(family, nodes, end) !== undefined);
  return new Set(
    page.things.flatMap((one) => (one.kind === 'line' && isJoining(one) ? [one.id] : [])),
  );
}

/** Whether an end is at one of the nodes itself: what lies in one is not in its middle. */
const isOneOf = (nodes: ReadonlyMap<string, number>, { thing }: End): boolean =>
  thing !== undefined && nodes.has(thing);

/** Those that find their own place: a lifeline stands where its messages need it. */
export const canBeLaidOut = (thing: Thing | undefined): boolean =>
  thing?.kind === 'shape' &&
  !thing.locked &&
  thing.placed === undefined &&
  thing.shape !== 'umlLifeline' &&
  thing.shape !== ROW;

/** The corner of all together. */
const cornerOf = (boxes: readonly Box[]): Point => {
  const all = boxAround(boxes);
  return { x: all?.x ?? 0, y: all?.y ?? 0 };
};

/** The page with the boxes in new places. The corner of all together stays where it is. */
export function laidOut(
  page: Page,
  boxes: ReadonlyMap<string, Box>,
  name: LayoutName,
  { gap, isTurned }: LayoutSpace = LAYOUT_SPACE,
): Page {
  if (boxes.size < 2) return page;
  const family = familyOf(page.things);
  const nodes = [...boxes.values()];
  const numbers = new Map([...boxes.keys()].map((id, i) => [id, i]));
  /** The lines between two of them, and those that lie within one. */
  const joins = new Map<string, readonly [number, number]>();
  page.things.forEach((thing) => {
    if (thing.kind !== 'line') return;
    const [from, to] = [thing.from, thing.to].map((end) => nodeAt(family, numbers, end));
    if (from !== undefined && to !== undefined) joins.set(thing.id, [from, to]);
  });
  const middles = nodes.map(middle);
  const found = (): Places => {
    if (name === 'lines') return middles;
    if (name === 'neat') return neat(nodes, middles, gap * NEAR);
    if (name === 'apart') return apart(nodes, middles, gap * APART);
    return FINDERS[name]({ nodes, edges: [...joins.values()], gap });
  };
  const axis = isTurned ? AXES[name] : undefined;
  const places = found().map(({ x, y }) => ({
    x: axis === 'x' ? 0 - x : x,
    y: axis === 'y' ? 0 - y : y,
  }));
  const corners = places.map(({ x, y }, i): Box => {
    const { width, height } = nodes[i] ?? { width: 0, height: 0 };
    return { x: x - width / 2, y: y - height / 2, width, height };
  });
  // Things that only go apart stay around the middle where they are
  const by = name === 'apart' ? { x: 0, y: 0 } : minus(cornerOf(nodes), cornerOf(corners));
  const moves = corners.map((box, i) => {
    const from = nodes[i] ?? box;
    // On whole pixels, as if they had been put there by hand; what did not move stays as it is
    if (Math.abs(box.x + by.x - from.x) < 0.01 && Math.abs(box.y + by.y - from.y) < 0.01)
      return { x: 0, y: 0 };
    return { x: Math.round(box.x + by.x) - from.x, y: Math.round(box.y + by.y) - from.y };
  });
  const lineOf = (line: Line): Line => {
    const join = joins.get(line.id);
    const after = lineAfter(line, join, moves, name);
    const [from, to] = join?.map((node) => corners[node]) ?? [];
    if (from === undefined || to === undefined || join?.[0] === join?.[1]) return after;
    const ends = treeEnds(name, gap, from, to);
    if (ends === undefined) return after;
    return {
      ...after,
      via: [],
      from: { ...after.from, at: isOneOf(numbers, after.from) ? ends[0] : undefined },
      to: { ...after.to, at: isOneOf(numbers, after.to) ? ends[1] : undefined },
    };
  };
  const change = (thing: Thing): Thing => {
    if (thing.kind === 'line') return lineOf(thing);
    const own = moves[numbers.get(thing.id) ?? -1];
    if (own === undefined || thing.kind !== 'shape' || (own.x === 0 && own.y === 0)) return thing;
    const within = turned(own, { x: 0, y: 0 }, -turnAround(page, thing));
    return { ...thing, box: { ...thing.box, ...add(thing.box, within) } };
  };
  // A line that lies in one of them goes along by itself
  const isInside = (thing: Thing): boolean =>
    around(family, thing).some((outer) => numbers.has(outer.id));
  const ids = page.things.flatMap((thing) => (isInside(thing) ? [] : [thing.id]));
  return patched(page, ids, change);
}

/** A line between two that moved finds its way anew; one that begins and ends at the same goes along with it. */
function lineAfter(
  line: Line,
  join: readonly [number, number] | undefined,
  moves: readonly Point[],
  name: LayoutName,
): Line {
  if (join === undefined) return line;
  const [from, to] = join;
  const [by, other] = [moves[from], moves[to]];
  if (by === undefined || other === undefined) return line;
  if (name !== 'lines' && by.x === other.x && by.y === other.y) return movedLine(line, by);
  if (name === 'apart' || name === 'neat') return line;
  const isFree = line.via.length === 0 && line.from.at === undefined && line.to.at === undefined;
  return isFree
    ? line
    : {
        ...line,
        via: [],
        from: { ...line.from, at: undefined },
        to: { ...line.to, at: undefined },
      };
}
