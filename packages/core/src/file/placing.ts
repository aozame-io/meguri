/** Finds places for shapes that a file has none for. What has a place stays there. */
import { boxAround, cornersOf, grow, overlaps, type Box, type Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { guessed } from '../draw/text';
import { settled } from '../editor/settling';
import { keyOfArrow } from '../looks';
import { plain, TEXT_LOOK, type Page, type Shape, type Thing } from '../model';
import { isLane, titleOf } from '../shapes/lanes';
import { around, familyOf, placeOf } from '../shapes/place';
import { CELL, ROW } from '../shapes/tables';
import { sizeOf } from '../written/sizes';
import type { Direction, SketchEdge } from '../written/sketch';
import { placing } from '../written/things';
import type { Unplaced } from './rough';
import { wrong } from './values';

/** Around what lies in a container, and above that where it has a title. */
const PAD = 20;
const TITLE = 30;
/** From one that is there to one that is put beside it. */
const GAP = 60;
const STEP = 20;
const PICTURE = 60;

/** As large as its text needs. */
function sizeFor({ text, shape, textLook, image, placed: spot }: Shape): Size {
  if (spot !== undefined && text.length > 0) return { width: 0, height: 0 };
  if (image !== undefined) return { width: PICTURE, height: PICTURE };
  const label = plain(text);
  const { width, height } = sizeOf({ id: '', label, shape, group: undefined }, guessed);
  const by = label === '' ? 1 : Math.max(1, textLook.size / TEXT_LOOK.size);
  return { width: Math.ceil(width * by), height: Math.ceil(height * by) };
}
/** Where what lies in it begins. */
function cornerIn(home: Shape | undefined): Point {
  if (home === undefined) return { x: 0, y: 0 };
  const title = isLane(home)
    ? titleOf(home.box.width, home.box.height, home.params)
    : home.text.length > 0
      ? TITLE
      : 0;
  return { x: PAD, y: title + PAD };
}

/** Beside the first one it is joined with, the way the lines go, where nothing else is. `aim` is where that line ends, inside of it. */
function besideOthers(
  { id, box: { width, height } }: Shape,
  others: ReadonlyMap<string, Box>,
  edges: readonly SketchEdge[],
  way: Direction,
  aim: Point | undefined,
): Box {
  const [first] = edges.flatMap(({ from, to }) => {
    const [before, after] = [others.get(from), others.get(to)];
    if (to === id && before !== undefined) return [{ at: before, isAfter: true }];
    return from === id && after !== undefined ? [{ at: after, isAfter: false }] : [];
  });
  const isAcross = way === 'right' || way === 'left';
  const all = boxAround([...others.values()].flatMap(cornersOf));
  const at = first?.at ?? all ?? { x: 0, y: 0, width: 0, height: 0 };
  // Below all of them where nothing joins it
  const isForward = (first?.isAfter ?? true) === (way === 'down' || way === 'right');
  const middle = aim ?? { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  const along = isAcross
    ? {
        x: isForward ? at.x + at.width + GAP : at.x - GAP - width,
        y: middle.y - height / 2,
      }
    : {
        x: middle.x - width / 2,
        y: isForward ? at.y + at.height + GAP : at.y - GAP - height,
      };
  const start = { x: Math.round(along.x), y: Math.round(along.y), width, height };
  const boxes = [...others.values()];
  const isFree = (box: Box): boolean => boxes.every((one) => !overlaps(grow(one, STEP / 2), box));
  // As many steps as there can be until all others are passed
  const far = (all?.width ?? 0) + (all?.height ?? 0) + width + height;
  const tries = Array.from({ length: Math.ceil(far / STEP) + 2 }, (_, i) => i * STEP);
  const moved = (by: number): Box =>
    isAcross ? { ...start, y: start.y + by } : { ...start, x: start.x + by };
  return moved(tries.find((by) => isFree(moved(by))) ?? far);
}

/** The way that most lines of a page go already. */
function wayOn({ things }: Page): Direction {
  // A line that was just added says nothing yet
  const leans = things.flatMap((one) => (one.kind === 'line' ? (one.leans ?? []) : []));
  return leans.filter((one) => one === 'across').length * 2 > leans.length ? 'right' : 'down';
}

/** The page with a place for each of `unplaced`. */
export function placed(page: Page, unplaced: Unplaced, asked: Direction | undefined): Page {
  if (unplaced.size === 0) return page;
  const way = asked ?? wayOn(page);
  const open = new Set<string>();
  /** Those whose size goes by what lies in them. */
  const unsized = new Set<string>();
  let things: readonly Thing[] = page.things.map((thing) => {
    if (thing.kind !== 'shape' || !unplaced.has(thing)) return thing;
    if (thing.shape === ROW || thing.shape === CELL)
      throw wrong(`the box of “${thing.id}”, a part of a table,`, '4 numbers');
    const size = unplaced.get(thing);
    if (thing.placed === undefined) open.add(thing.id);
    if (size === undefined) unsized.add(thing.id);
    const isStack = size === undefined && thing.stack !== undefined;
    return {
      ...thing,
      box: { x: 0, y: 0, ...(size ?? sizeFor(thing)) },
      ...(isStack ? { sizing: { width: 'content', height: 'content', ...thing.sizing } } : {}),
    };
  });
  const change = (boxes: ReadonlyMap<string, Box>): void => {
    things = things.map((thing) => {
      const box = boxes.get(thing.id);
      return box === undefined || thing.kind !== 'shape' ? thing : { ...thing, box };
    });
  };
  const family = familyOf(things);
  const homeOf = ({ parent }: Thing): string | undefined =>
    family.byId.get(parent ?? '')?.kind === 'shape' ? parent : undefined;
  const homes = [...new Set(things.flatMap((one) => (open.has(one.id) ? [homeOf(one)] : [])))];
  const depth = (id: string | undefined): number => {
    const thing = family.byId.get(id ?? '');
    return thing === undefined ? 0 : 1 + around(family, thing).length;
  };

  /** The middle of what the first line of a shape joins it with, from the corner of `home`. */
  const aimOf = ({ id }: Shape, home: Shape | undefined): Point | undefined => {
    const now = familyOf(things);
    const ends = things.flatMap((line) => {
      if (line.kind !== 'line') return [];
      const [from, to] = [line.from.thing, line.to.thing];
      const other = now.byId.get((from === id ? to : to === id ? from : undefined) ?? '');
      return other?.kind === 'shape' && !open.has(other.id) ? [placeOf(now, other).box] : [];
    });
    const [end] = ends;
    if (end === undefined) return undefined;
    const from = home === undefined ? { x: 0, y: 0 } : placeOf(now, home).box;
    return { x: end.x + end.width / 2 - from.x, y: end.y + end.height / 2 - from.y };
  };

  /** Lays out what lies directly in one container. */
  const lay = (id: string | undefined): void => {
    const home = things.find((one): one is Shape => one.kind === 'shape' && one.id === id);
    if (home?.stack !== undefined) {
      ({ things } = settled({ ...page, things: [] }, { ...page, things }, guessed));
      return;
    }
    const inner = things.filter(
      (one): one is Shape => one.kind === 'shape' && one.placed === undefined && homeOf(one) === id,
    );
    const ids = new Set(inner.map((one) => one.id));
    const seen = (end: string | undefined): string | undefined => {
      const thing = family.byId.get(end ?? '');
      if (thing === undefined) return undefined;
      return [thing, ...around(family, thing)].find((one) => ids.has(one.id))?.id;
    };
    const edges = things.flatMap((line): SketchEdge[] => {
      if (line.kind !== 'line') return [];
      const [from, to] = [seen(line.from.thing), seen(line.to.thing)];
      if (from === undefined || to === undefined || from === to) return [];
      const [start, end] = [line.start, line.end].map(keyOfArrow);
      return [{ from, to, label: plain(line.text), start: start ?? 'none', end: end ?? 'none' }];
    });
    const corner = cornerIn(home);
    const settledOnes = inner.filter((one) => !open.has(one.id));
    if (settledOnes.length === 0) {
      const nodes = inner.map(({ id: own, box }) => ({
        id: own,
        label: '',
        shape: 'rectangle',
        group: undefined,
        size: { width: box.width, height: box.height },
      }));
      const { boxes } = placing({ nodes, edges, groups: [], direction: way }, guessed)();
      change(
        new Map(
          [...boxes].map(([own, box]) => [
            own,
            { ...box, x: box.x + corner.x, y: box.y + corner.y },
          ]),
        ),
      );
    } else {
      const known = new Map(settledOnes.map(({ id: own, box }) => [own, box]));
      inner.forEach((one) => {
        if (open.has(one.id))
          known.set(one.id, besideOthers(one, known, edges, way, aimOf(one, home)));
      });
      change(known);
    }
    if (home === undefined) return;
    // A frame that has a size only grows for what was just put into it
    const isSized = !unsized.has(home.id);
    const reach = things.flatMap((one) =>
      one.kind === 'shape' && ids.has(one.id) && !(isSized && !open.has(one.id))
        ? cornersOf(one.box)
        : [],
    );
    const right = Math.max(...reach.map(({ x }) => x)) + PAD;
    const bottom = Math.max(...reach.map(({ y }) => y)) + PAD;
    change(
      new Map([
        [
          home.id,
          {
            ...home.box,
            width: Math.max(home.box.width, right),
            height: Math.max(home.box.height, bottom),
          },
        ],
      ]),
    );
  };
  // From the inside out: how large a container is goes by what lies in it
  homes.toSorted((a, b) => depth(b) - depth(a)).forEach(lay);
  return { ...page, things };
}
