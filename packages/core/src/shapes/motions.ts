import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
/** The page as it is a while after its motions began, and back from there to how it is drawn. */
import { tidy } from '../canvas/marks';
import type { Line, Look, Page, Shape, TextLook, Thing } from '../model';
import {
  clockOf,
  isRest,
  MOTION_TIME,
  movedAt,
  REST,
  soundMotion,
  soundValue,
  valueAt,
  withKey,
  type Moved,
  type MotionWay,
} from '../motion';
import { FLAT, soundTilt, type Tilt } from '../tilt';
import { lineBy, lineThrough, shapeBy } from './larger';
import { around, familyOf, withInner } from './place';
import { changedAt, placesOf } from './things';

export type Mover = Shape | Line;
const NONE: readonly Mover[] = [];
const known = new WeakMap<Page['things'], readonly Mover[]>();
/** The shapes and lines of a page that move by themselves. */
export function movingOn({ things }: Page): readonly Mover[] {
  const before = known.get(things);
  if (before !== undefined) return before;
  const found = things.filter(
    (thing): thing is Mover => thing.kind !== 'layer' && thing.motion !== undefined,
  );
  const moving = found.length === 0 ? NONE : found;
  known.set(things, moving);
  return moving;
}

/** What the motions make of one thing: its own, and those of all that it lies in. */
type Change = {
  readonly own: Moved;
  /** How many times as large the things around it are, and it is with its own. */
  readonly outer: number;
  readonly scale: number;
  /** What is left of the opacity by the things around it. */
  readonly faint: number;
};
/** Nothing for a shape that is as it is drawn. */
type TimeOf = (thing: Mover) => number | undefined;

function changesOf(page: Page, timeOf: TimeOf): ReadonlyMap<string, Change> {
  const moves = new Map(
    movingOn(page).flatMap((shape): [ThingId, Moved][] => {
      const time = timeOf(shape);
      if (time === undefined || shape.motion === undefined) return [];
      const all = movedAt(shape.motion, time);
      const { opacity, drawn } = all;
      const moved = shape.kind === 'line' ? { ...REST, opacity, drawn } : all;
      return isRest(moved) ? [] : [[shape.id, moved]];
    }),
  );
  if (moves.size === 0) return new Map();
  const family = familyOf(page.things);
  return new Map(
    [...withInner(family, moves.keys())].flatMap((id): [string, Change][] => {
      const thing = family.byId.get(id);
      if (thing === undefined) return [];
      const all = around(family, thing).flatMap((one) => moves.get(one.id) ?? []);
      const own = moves.get(id) ?? REST;
      const outer = all.reduce((sum, { scale }) => sum * scale, 1);
      const faint = all.reduce((sum, { opacity }) => sum * opacity, 1);
      return [[id, { own, outer, scale: outer * own.scale, faint }]];
    }),
  );
}

/** It grows around its middle, and what lies in it goes along. */
const boxOf = ({ x, y, width, height }: Box, { own, outer, scale }: Change): Box => ({
  x: tidy((x + own.x) * outer + (width * (outer - scale)) / 2),
  y: tidy((y + own.y) * outer + (height * (outer - scale)) / 2),
  width: tidy(width * scale),
  height: tidy(height * scale),
});
type Boxes = { readonly was: Box; readonly at: Box; readonly next: Box };
/** Back from there. A side that the edit left alone is as it was drawn, and not rounded twice. */
function drawnBox({ was, at, next }: Boxes, { own, outer, scale }: Change): Box {
  const back = (to: 'x' | 'y', along: 'width' | 'height') => {
    const isAsLong = next[along] === at[along];
    const size = isAsLong ? was[along] : tidy(next[along] / scale);
    const place =
      isAsLong && next[to] === at[to]
        ? was[to]
        : isAsLong
          ? tidy(was[to] + (next[to] - at[to]) / outer)
          : tidy((next[to] - (size * (outer - scale)) / 2) / outer - own[to]);
    return { place, size };
  };
  const [across, down] = [back('x', 'width'), back('y', 'height')];
  return { x: across.place, y: down.place, width: across.size, height: down.size };
}

function changed(thing: Thing, change: Change): Thing {
  if (thing.kind === 'layer') return thing;
  const { own, scale } = change;
  const opacity = change.faint * own.opacity;
  const fainter = <T extends Thing & { look: Look }>(one: T): T =>
    opacity === 1 && own.drawn === 1
      ? one
      : {
          ...one,
          look: {
            ...one.look,
            opacity: one.look.opacity * opacity,
            ...(own.drawn < 1 && { drawn: own.drawn }),
          },
        };
  if (thing.kind === 'line') {
    const large =
      scale === 1
        ? thing
        : lineThrough(lineBy(thing, scale), ({ x, y }) => ({ x: x * scale, y: y * scale }));
    return fainter(large);
  }
  const large = scale === 1 ? thing : shapeBy(thing, scale);
  const tilt = tiltBy(thing.tilt, own, 1);
  return fainter({
    ...large,
    ...(tilt !== thing.tilt && { tilt }),
    box: boxOf(thing.box, change),
    rotation: thing.rotation + own.turn,
  });
}

/** How it is turned in space, and by its motion as well. */
function tiltBy(tilt: Tilt | undefined, { tiltX, tiltY, depth }: Moved, by: 1 | -1) {
  if (tiltX === 0 && tiltY === 0 && depth === 0) return tilt;
  const now = tilt ?? FLAT;
  return soundTilt({
    ...now,
    x: now.x + tiltX * by,
    y: now.y + tiltY * by,
    depth: now.depth + depth * by,
  });
}

const pageWith = (page: Page, changes: ReadonlyMap<string, Change>): Page =>
  changes.size === 0
    ? page
    : changedAt(page, placesOf(page.things, changes.keys()), (thing) => {
        const change = changes.get(thing.id);
        return change === undefined ? thing : changed(thing, change);
      });

/** The page that long after its motions began, in milliseconds. */
export const pageAt = (page: Page, time: number): Page => pageBy(page, () => time);
/** The same where each shape may have begun at another time. */
export const pageBy = (page: Page, timeOf: TimeOf): Page =>
  movingOn(page).length === 0 ? page : pageWith(page, changesOf(page, timeOf));

/** Each part as it was drawn, unless the edit changed that part. */
function kept<T extends object>(drawn: T, moved: T, next: T, large: T): T {
  const [was, is, by] = [moved, next, large].map(
    (one) => new Map<string, unknown>(Object.entries(one)),
  );
  const before = new Map<string, unknown>(Object.entries(drawn));
  const names = [...new Set([...before.keys(), ...(is?.keys() ?? [])])];
  const parts = names.map((name): [string, unknown] => {
    const isSame = JSON.stringify(is?.get(name)) === JSON.stringify(was?.get(name));
    return [name, isSame ? before.get(name) : by?.get(name)];
  });
  return { ...next, ...Object.fromEntries(parts) };
}

/** What an edit made of a page in the middle of its motions, and what that page was. */
export type Edited = {
  readonly drawn: Page;
  /** The one that was edited: `drawn` at that time. */
  readonly seen: Page;
  readonly time: number;
  readonly next: Page;
  /** Whether a new place, turn and opacity count for that time only, and become keys. */
  readonly records: boolean;
};
/** The page as it is drawn, after an edit of the page as it is at that time. */
export function drawnFrom({ drawn, seen, time, next, records }: Edited): Page {
  const changes = changesOf(drawn, () => time);
  if (next === seen) return drawn;
  if (changes.size === 0 && !records) return next;
  const [before, then] = [familyOf(drawn.things).byId, familyOf(seen.things).byId];
  const longest = Math.max(0, ...movingOn(drawn).map(({ motion }) => motion?.length ?? 0));
  const back = (thing: Thing): Thing => {
    const [was, at] = [before.get(thing.id), then.get(thing.id)];
    if (thing === at) return was ?? thing;
    if (was === undefined || at === undefined || thing.kind === 'layer') return thing;
    const change = changes.get(thing.id) ?? { own: REST, outer: 1, scale: 1, faint: 1 };
    const { scale, own } = change;
    const opacity = change.faint * own.opacity;
    const lookOf = (by: Look, drawnLook: Look): Look => ({
      ...by,
      opacity: opacity === 0 ? drawnLook.opacity : Math.min(1, tidy(thing.look.opacity / opacity)),
    });
    if (thing.kind === 'line') {
      if (was.kind !== 'line' || at.kind !== 'line') return thing;
      const small =
        scale === 1
          ? thing
          : lineThrough(lineBy(thing, 1 / scale), ({ x, y }) => ({ x: x / scale, y: y / scale }));
      return {
        ...kept(was, at, thing, small),
        look: kept(was.look, at.look, thing.look, lookOf(small.look, was.look)),
        textLook: kept(was.textLook, at.textLook, thing.textLook, small.textLook),
      };
    }
    if (was.kind !== 'shape' || at.kind !== 'shape') return thing;
    const small = scale === 1 ? thing : shapeBy(thing, 1 / scale);
    const text: TextLook = kept(was.textLook, at.textLook, thing.textLook, small.textLook);
    const shape: Shape = {
      ...kept(was, at, thing, small),
      look: kept(was.look, at.look, thing.look, lookOf(small.look, was.look)),
      textLook: text,
      box: drawnBox({ was: was.box, at: at.box, next: thing.box }, change),
      rotation: thing.rotation === at.rotation ? was.rotation : thing.rotation - own.turn,
      ...(thing.tilt !== at.tilt && { tilt: tiltBy(thing.tilt, own, -1) }),
    };
    return records && thing.parent === was.parent
      ? recorded(
          shape,
          was,
          thing.look.opacity === at.look.opacity ? undefined : thing.look.opacity / change.faint,
        )
      : shape;
  };
  /** What changed of its place, its turn and its opacity becomes keys at that time. `faded`: its new opacity. */
  const recorded = (shape: Shape, was: Shape, faded: number | undefined): Shape => {
    const { box, look } = shape;
    const isAsLarge = box.width === was.box.width && box.height === was.box.height;
    const [flat, tilt] = [was.tilt ?? FLAT, shape.tilt ?? FLAT];
    const ways: [MotionWay, number][] = [
      ['x', isAsLarge ? box.x - was.box.x : 0],
      ['y', isAsLarge ? box.y - was.box.y : 0],
      ['turn', shape.rotation - was.rotation],
      ['tiltX', tilt.x - flat.x],
      ['tiltY', tilt.y - flat.y],
      ['depth', tilt.depth - flat.depth],
    ];
    const start = shape.motion ?? { length: longest === 0 ? MOTION_TIME : longest, keys: {} };
    const clock = clockOf(start, time);
    const valueOf = (way: MotionWay): number => valueAt(way, start.keys[way], clock);
    const keyed: [MotionWay, number][] = [
      ...ways.flatMap(([way, by]): [MotionWay, number][] =>
        by === 0 ? [] : [[way, valueOf(way) + by]],
      ),
      ...(faded === undefined || was.look.opacity === 0
        ? []
        : [['opacity', faded / was.look.opacity] satisfies [MotionWay, number]]),
    ];
    if (keyed.length === 0) return shape;
    const motion = keyed.reduce(
      (all, [way, to]) => withKey(all, way, { at: clock, to: soundValue(way, to) }),
      start,
    );
    return {
      ...shape,
      motion: soundMotion(motion),
      box: isAsLarge ? was.box : box,
      rotation: was.rotation,
      ...(shape.tilt !== was.tilt && { tilt: was.tilt && { ...was.tilt, camera: tilt.camera } }),
      look: { ...look, opacity: was.look.opacity },
    };
  };
  const things = next.things.map(back);
  return { ...next, things };
}
