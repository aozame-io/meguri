/** Bundles lines with a tie, and lets them go again. */
import { ThingId, sure } from '../brands';
import { between, distance, middle, type Box, type Point } from '../canvas/geometry';
import { newShape } from '../file/fresh';
import { laneOf, LANE, TIE, tiedLines } from '../lines/ties';
import type { Line, Page, Shape, Thing } from '../model';
import type { Editor } from './editor';
import { inserted, patched, removed } from './edits';

/** How thick the bar is that can be taken. */
const THICK = 10;
/** Where along the ways the nearest place is looked for. */
const PARTS = [0.5, 0.4, 0.6, 0.3, 0.7];

const lengthFor = (count: number, lane: number): number => Math.max(THICK * 2, (count + 1) * lane);
/** As long as its lanes ask for, around the same middle. */
function sized(tie: Shape, count: number): Shape {
  const { box } = tie;
  const [long, isUp] = [lengthFor(count, laneOf(tie)), box.height >= box.width];
  if ((isUp ? box.height : box.width) === long) return tie;
  const at = middle(box);
  const [width, height] = isUp ? [box.width, long] : [long, box.height];
  return { ...tie, box: { x: at.x - width / 2, y: at.y - height / 2, width, height } };
}
/** The page after an edit, with the ties as long as the number of their lines asks for now. */
export function tiesSized(before: Page, after: Page): Page {
  const now = tiedLines(after);
  if (now.size === 0) return after;
  const was = tiedLines(before);
  const old = new Map(before.things.map((thing) => [thing.id, thing]));
  const ids = [...now.keys()];
  return patched(after, ids, (thing) => {
    if (thing.kind !== 'shape' || thing.shape !== TIE) return thing;
    const [count, other] = [now.get(thing.id)?.length ?? 0, old.get(thing.id)];
    const lane = other?.kind === 'shape' ? laneOf(other) : undefined;
    return count === was.get(thing.id)?.length && lane === laneOf(thing)
      ? thing
      : sized(thing, count);
  });
}

/** The point at a part of a way of straight pieces. */
function partOf(points: readonly Point[], part: number): Point {
  const lengths = points.slice(1).map((to, i) => distance(points[i] ?? to, to));
  let left = lengths.reduce((sum, one) => sum + one, 0) * part;
  const at = lengths.findIndex((one) => {
    if (left <= one) return true;
    left -= one;
    return false;
  });
  const [from, to] = [points[at] ?? points[0], points[at + 1] ?? points.at(-1)];
  if (from === undefined || to === undefined) return { x: 0, y: 0 };
  return between(from, to, left / Math.max(1e-6, lengths[at] ?? 1));
}
const meanOf = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

type Way = { readonly id: string; readonly points: readonly Point[]; readonly isBack: boolean };
/** Where the lines run closest together, and the order in which they pass there. */
function placeFor(ways: readonly Way[]): { at: Point; isUp: boolean; ids: string[] } {
  const spots = PARTS.map((part) => {
    const points = ways.map((way) => partOf(way.points, way.isBack ? 1 - part : part));
    const at = meanOf(points);
    return { at, points, wide: points.reduce((sum, point) => sum + distance(point, at), 0) };
  });
  const best = spots.reduce((a, b) => (b.wide < a.wide ? b : a));
  const runs = ways.reduce(
    (sum, { points }) => {
      const [from, to] = [points[0], points.at(-1)];
      if (from === undefined || to === undefined) return sum;
      return { x: sum.x + Math.abs(to.x - from.x), y: sum.y + Math.abs(to.y - from.y) };
    },
    { x: 0, y: 0 },
  );
  const isUp = runs.x >= runs.y;
  const across = isUp ? 'y' : 'x';
  /** By where both of its ends are: so the lines do not cross on their way to the tie. */
  const spotOf = ({ points }: Way): number =>
    (points[0]?.[across] ?? 0) + (points.at(-1)?.[across] ?? 0);
  const ids = ways.toSorted((a, b) => spotOf(a) - spotOf(b)).map(({ id }) => id);
  return { at: best.at, isUp, ids };
}
/** Whether a line goes the other way than the first one. */
function isAgainst(first: readonly Point[], points: readonly Point[]): boolean {
  const [a, b, c, d] = [first[0], first.at(-1), points[0], points.at(-1)];
  if (a === undefined || b === undefined || c === undefined || d === undefined) return false;
  return (b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y) < 0;
}

const withoutTies = (page: Page, isGone: (line: Line, tie: ThingId) => boolean): Page =>
  patched(
    page,
    page.things.flatMap(({ id, kind }) => (kind === 'line' ? [id] : [])),
    (thing) => {
      if (thing.kind !== 'line' || thing.ties === undefined) return thing;
      const kept = thing.ties.flatMap((tie, i) =>
        isGone(thing, tie) ? [] : [{ tie, lane: thing.lanes?.[i] ?? 0 }],
      );
      if (kept.length === thing.ties.length) return thing;
      return kept.length === 0
        ? { ...thing, ties: undefined, lanes: undefined }
        : { ...thing, ties: kept.map(({ tie }) => tie), lanes: kept.map(({ lane }) => lane) };
    },
  );

const isTie = (thing: Thing): boolean => thing.kind === 'shape' && thing.shape === TIE;

export function bundleCommands(editor: Editor) {
  const lines = (): Line[] => editor.chosen().filter((thing) => thing.kind === 'line');
  const chosenTies = (): ThingId[] =>
    editor.chosen().flatMap((thing) => (isTie(thing) ? [thing.id] : []));
  return {
    canBundle: (): boolean => lines().length > 1,
    isBundled: (): boolean =>
      chosenTies().length > 0 || lines().some((line) => (line.ties?.length ?? 0) > 0),
    /** A tie where the chosen lines are closest to each other: from then on they run side by side through it. */
    bundle(): void {
      const scene = editor.scene();
      const all = lines().flatMap(({ id }) => scene.lines.get(id) ?? []);
      const [first] = all;
      if (first === undefined || all.length < 2) return;
      const ways = all.map(({ line, points }) => ({
        id: line.id,
        points,
        isBack: isAgainst(first.points, points),
      }));
      const { at, isUp, ids } = placeFor(ways);
      const long = lengthFor(ids.length, LANE);
      const size = isUp ? { width: THICK, height: long } : { width: long, height: THICK };
      const corner = {
        x: Math.round(at.x - size.width / 2),
        y: Math.round(at.y - size.height / 2),
      };
      const box: Box = { ...corner, ...size };
      const made = newShape(TIE, editor.layer(), box);
      const tie: Shape = {
        ...made,
        params: { ...made.params, tie: 1, tieSpacing: LANE },
        look: { ...made.look, fill: undefined, strokeWidth: 3 },
      };
      editor.edit(
        (page) =>
          inserted(
            patched(page, ids, (thing) => {
              if (thing.kind !== 'line') return thing;
              const { ties = [], lanes = ties.map(() => 0) } = thing;
              const lane = ids.indexOf(thing.id);
              // In the order in which the line comes to them
              const start = scene.lines.get(thing.id)?.points[0] ?? at;
              const near = ties.findIndex((id) => {
                const other = scene.placed.get(id);
                return (
                  other !== undefined && distance(start, middle(other.box)) > distance(start, at)
                );
              });
              const to = near === -1 ? ties.length : near;
              return {
                ...thing,
                ties: ties.toSpliced(to, 0, sure(ThingId, tie.id)),
                lanes: lanes.toSpliced(to, 0, lane),
              };
            }),
            [tie],
          ),
        { select: [tie.id] },
      );
    },
    /** Of chosen ties, all their lines go free; of chosen lines, only those. A tie without lines is gone. */
    unbundle(): void {
      const [ties, own] = [new Set(chosenTies()), new Set(lines().map(({ id }) => id))];
      editor.edit((page) => {
        const freed = withoutTies(page, (line, tie) => own.has(line.id) || ties.has(tie));
        const still = tiedLines(freed);
        const empty = [...tiedLines(page).keys(), ...ties].filter((id) => !still.has(id));
        return removed(freed, empty);
      });
    },
    /** The lines that run through the chosen ties. */
    chooseTied(): void {
      const all = tiedLines(editor.page());
      editor.select(chosenTies().flatMap((id) => (all.get(id) ?? []).map((line) => line.id)));
    },
  };
}
