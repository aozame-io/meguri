/**
 * What the files count from another place than we do. In them a shape in a turned one keeps its place and its turn on the
 * sheet, where ours goes along with what it lies in. And the fixed place of a line on a shape is there one on the form
 * before it is laid on its side, where ours is one of the box as it is seen.
 */
import { middle, turned, type Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { End, Line, Shape, Thing } from '../model';
import { familyOf, type Family } from '../shapes/place';
import { parseStyle } from './style';

type Way = 'ours' | 'files';
/** What was read for a thing that had to be changed, so that one that nobody touched is written as it was. */
const readAs = new WeakMap<Thing, Thing>();

/** By how much all that it lies in is turned, on the sheet. */
function outerTurn(family: Family, shape: Shape, way: Way): number {
  const seen = new Set<Thing>();
  let turn = 0;
  let outer = shape.parent === undefined ? undefined : family.byId.get(shape.parent);
  // oxlint-disable-next-line no-restricted-syntax -- goes out from parent to parent and stops at the layer
  while (outer?.kind === 'shape' && !seen.has(outer)) {
    seen.add(outer);
    turn += outer.rotation;
    // In the files the nearest one says it for all
    if (way === 'ours') return turn;
    outer = outer.parent === undefined ? undefined : family.byId.get(outer.parent);
  }
  return turn;
}
function turnedShape(shape: Shape, family: Family, way: Way): Shape {
  const by = outerTurn(family, shape, way);
  const outer = shape.parent === undefined ? undefined : family.byId.get(shape.parent);
  if (by === 0 || outer?.kind !== 'shape') return shape;
  const sign = way === 'ours' ? -1 : 1;
  const { box } = shape;
  const shift = {
    x: (shape.placed?.x ?? 0) * outer.box.width,
    y: (shape.placed?.y ?? 0) * outer.box.height,
  };
  const center = middle({ ...box, x: box.x + shift.x, y: box.y + shift.y });
  const now = turned(center, middle({ ...outer.box, x: 0, y: 0 }), sign * by);
  return {
    ...shape,
    rotation: tidy(shape.rotation + sign * by),
    box: {
      ...box,
      x: tidy(now.x - box.width / 2 - shift.x),
      y: tidy(now.y - box.height / 2 - shift.y),
    },
  };
}

const quarter = ({ x, y }: Point): Point => ({ x: 1 - y, y: x });
const turnedBy = (point: Point, quarters: number): Point =>
  Array.from({ length: ((quarters % 4) + 4) % 4 }).reduce<Point>(quarter, point);
/** Only a place that is not brought to the edge goes along when the shape is turned over. */
function endIn(end: End, line: Line, family: Family, [name, way]: readonly [string, Way]): End {
  const shape = end.thing === undefined ? undefined : family.byId.get(end.thing);
  if (end.at === undefined || shape?.kind !== 'shape') return end;
  const turns = shape.params['turns'] ?? 0;
  const isFlipped = shape.flipX || shape.flipY;
  if (turns === 0 && !isFlipped) return end;
  const style = parseStyle(line.kept?.cell.attrs['style'] ?? '');
  const isFree = isFlipped && style.get(`${name}Perimeter`) === '0';
  const flipped = ({ x, y }: Point): Point => ({
    x: isFree && shape.flipX ? 1 - x : x,
    y: isFree && shape.flipY ? 1 - y : y,
  });
  if (turns === 0 && !isFree) return end;
  return {
    ...end,
    at: way === 'ours' ? flipped(turnedBy(end.at, turns)) : turnedBy(flipped(end.at), -turns),
  };
}

function changed(thing: Thing, family: Family, way: Way): Thing {
  if (thing.kind === 'layer') return thing;
  if (thing.kind === 'shape') return turnedShape(thing, family, way);
  const from = endIn(thing.from, thing, family, ['exit', way]);
  const to = endIn(thing.to, thing, family, ['entry', way]);
  return from === thing.from && to === thing.to ? thing : { ...thing, from, to };
}

export function asOurs(things: readonly Thing[]): readonly Thing[] {
  const family = familyOf(things);
  return things.map((thing) => {
    const now = changed(thing, family, 'ours');
    if (now !== thing) readAs.set(now, thing);
    return now;
  });
}
/** The other way. A thing that would be read to be the same again is the one that was read. */
export function asInFiles(things: readonly Thing[]): readonly Thing[] {
  const family = familyOf(things);
  return things.map((thing) => {
    const now = changed(thing, family, 'files');
    const before = readAs.get(thing);
    return before !== undefined && isLike(before, now) ? before : now;
  });
}
const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.02;
const nearPoint = (a: Point | undefined, b: Point | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && near(a.x, b.x) && near(a.y, b.y));
function isLike(before: Thing, now: Thing): boolean {
  if (before.kind === 'shape' && now.kind === 'shape')
    return near(before.rotation, now.rotation) && nearPoint(before.box, now.box);
  return (
    before.kind === 'line' &&
    now.kind === 'line' &&
    nearPoint(before.from.at, now.from.at) &&
    nearPoint(before.to.at, now.to.at)
  );
}
