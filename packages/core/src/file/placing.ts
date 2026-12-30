/** Finds places for shapes that a file has none for. What has a place stays there. */
import type { ThingId } from '../brands';
import { boxAround, cornersOf, middle, minus, type Box, type Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { faultsIn } from '../draw/legible';
import { sceneOf, type Scene } from '../draw/scene';
import { guessed } from '../draw/text';
import { nameBeside } from '../draw/textBounds';
import { settled } from '../editor/settling';
import { parted } from '../lines/parting';
import { keyOfArrow } from '../looks';
import { plain, TEXT_LOOK, type End, type Page, type Shape, type Thing } from '../model';
import { isLane, titleOf } from '../shapes/lanes';
import { around, familyOf, placeOf, type Family } from '../shapes/place';
import { CELL, ROW } from '../shapes/tables';
import { placing } from '../written/placing';
import { sizeOf } from '../written/sizes';
import type { Direction, SketchEdge } from '../written/sketch';
import { besideJoined, type Joined } from './beside';
import type { Unplaced } from './rough';
import { wrong } from './values';

/** Around what lies in a container, and above that where it has a title. */
const PAD = 20;
const TITLE = 30;
/** From one that is there to one that is put beside it. */
const GAP = 60;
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

/** What a shape takes up with the name beside it, counted as its own box is. */
function roomFor(shape: Shape): Box {
  const name = nameBeside({ shape, box: shape.box, rotation: 0 }, guessed);
  const room = boxAround([shape.box, ...(name === undefined ? [] : [name])].flatMap(cornersOf));
  return room ?? shape.box;
}
/** Below all others, or else at the corner. */
function belowAll({ box }: Shape, taken: readonly Box[]): Box {
  const all = boxAround(taken.flatMap(cornersOf));
  if (all === undefined) return box;
  const x = Math.round(all.x + (all.width - box.width) / 2);
  return { ...box, x, y: Math.round(all.y + all.height + GAP) };
}

/** The way that most lines of a page go already. */
function wayOn({ things }: Page, unplaced: Unplaced): Direction {
  // A line that was just added says nothing yet
  const leans = things.flatMap((one) => (one.kind === 'line' ? (one.leans ?? []) : []));
  if (leans.length > 0)
    return leans.filter((one) => one === 'across').length * 2 > leans.length ? 'right' : 'down';
  // Drawn by hand, the lines say it by where they go
  const family = familyOf(things);
  const ways = things.flatMap((line) => {
    if (line.kind !== 'line') return [];
    const [from, to] = [line.from.thing, line.to.thing].map((id) => {
      const end = family.byId.get(id ?? '');
      return end?.kind === 'shape' && !unplaced.has(end)
        ? middle(placeOf(family, end).box)
        : undefined;
    });
    return from === undefined || to === undefined
      ? []
      : [Math.abs(to.x - from.x) - Math.abs(to.y - from.y)];
  });
  return ways.reduce((sum, by) => sum + Math.sign(by), 0) > 0 ? 'right' : 'down';
}

/** The page with a place for each of `unplaced`. */
export function placed(page: Page, unplaced: Unplaced, asked: Direction | undefined): Page {
  if (unplaced.size === 0) return page;
  const way = asked ?? wayOn(page, unplaced);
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

  /** Those that have no place until now. */
  const pending = new Set(open);
  /** The page as it is drawn with these too, without all that is still to come. */
  const sceneWith = (boxes: ReadonlyMap<string, Box>): Scene => {
    const isThere = (id: string | undefined): boolean => {
      const thing = family.byId.get(id ?? '');
      return (
        thing === undefined ||
        [thing, ...around(family, thing)].every((one) => !pending.has(one.id) || boxes.has(one.id))
      );
    };
    const there = things.flatMap((one): Thing[] => {
      if (!isThere(one.id)) return [];
      if (one.kind === 'line') return isThere(one.from.thing) && isThere(one.to.thing) ? [one] : [];
      const box = boxes.get(one.id);
      return [box === undefined || one.kind !== 'shape' ? one : { ...one, box }];
    });
    return sceneOf({ ...page, things: there }, { measure: guessed, live: false });
  };
  const linesAt = (id: string): ThingId[] =>
    things.flatMap((one) =>
      one.kind === 'line' && (one.from.thing === id || one.to.thing === id) ? [one.id] : [],
    );
  /** Puts what is new among what is there, those first that are joined with something. */
  const addTo = (home: Shape | undefined, inner: readonly Shape[], corner: Point): void => {
    const here = new Set(inner.flatMap(({ id }) => (open.has(id) ? [] : [id])));
    const waiting = new Set(inner.flatMap(({ id }) => (open.has(id) ? [id] : [])));
    /** What is there, or what it lies in where that has not been laid out against this yet. */
    const joinedWith = (id: string, from: Point, now: Family): Joined[] =>
      things.flatMap((line) => {
        if (line.kind !== 'line' || (line.from.thing === id) === (line.to.thing === id)) return [];
        const isBefore = line.to.thing === id;
        const end = now.byId.get((isBefore ? line.from.thing : line.to.thing) ?? '');
        if (end?.kind !== 'shape') return [];
        const all = [end, ...around(now, end)];
        const beside = all.find((one) => here.has(one.id));
        if (beside === undefined && (open.has(end.id) || all.some((one) => waiting.has(one.id))))
          return [];
        const { box } = placeOf(now, beside?.kind === 'shape' ? beside : end);
        const aim = minus(middle(placeOf(now, end).box), from);
        return [{ box: { ...box, ...minus(box, from) }, aim, isBefore }];
      });
    // One of them can be what the next is joined with
    [...waiting].forEach(() => {
      const now = familyOf(things);
      const from = home === undefined ? { x: 0, y: 0 } : placeOf(now, home).box;
      const left = things.filter(
        (one): one is Shape => one.kind === 'shape' && waiting.has(one.id),
      );
      const all = left.map((shape) => ({ shape, joined: joinedWith(shape.id, from, now) }));
      const next = all.find(({ joined }) => joined.length > 0) ?? all[0];
      if (next === undefined) return;
      const { shape, joined } = next;
      const taken = things.flatMap((one) =>
        one.kind === 'shape' && here.has(one.id) ? [roomFor(one)] : [],
      );
      const room = roomFor({ ...shape, box: { ...shape.box, x: 0, y: 0 } });
      const within =
        home === undefined || unsized.has(home.id)
          ? undefined
          : {
              ...corner,
              width: home.box.width - corner.x - PAD / 2,
              height: home.box.height - corner.y - PAD / 2,
            };
      const lines = [...sceneWith(new Map()).lines.values()].map(({ points }) =>
        points.map((point) => minus(point, from)),
      );
      const own = new Set([shape.id, ...linesAt(shape.id)]);
      const faultsAt = (box: Box): number =>
        faultsIn(sceneWith(new Map([[shape.id, box]])), own).length;
      const box = besideJoined(
        shape.box,
        joined,
        { taken, lines, within },
        { way, room, faultsAt },
      );
      waiting.delete(shape.id);
      pending.delete(shape.id);
      here.add(shape.id);
      change(new Map([[shape.id, box ?? belowAll(shape, taken)]]));
    });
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
      addTo(home, inner, corner);
    }
    ids.forEach((one) => {
      pending.delete(one);
    });
    if (home === undefined) return;
    // A frame that has a size only grows for what was just put into it
    const isSized = !unsized.has(home.id);
    const reach = things.flatMap((one) =>
      one.kind === 'shape' && ids.has(one.id) && !(isSized && !open.has(one.id))
        ? cornersOf(roomFor(one))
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
  const isNew = ({ thing }: End): boolean => thing !== undefined && open.has(thing);
  const lines = things.flatMap((one) =>
    one.kind === 'line' && (isNew(one.from) || isNew(one.to)) ? [one.id] : [],
  );
  return parted({ ...page, things }, new Set(lines));
}
