/** Pulling a line wider or thinner on the drawing, at the places where its shape says how wide it is. */
import { WIDEST_PART } from '../border';
import {
  add,
  between,
  distance,
  middle,
  minus,
  turned,
  type Point,
  type ScreenPoint,
} from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import { shapePath } from '../draw/thingMarks';
import type { Look } from '../look';
import { canPaint } from '../paint';
import { flattened, strokesOf } from '../shapes/path';
import type { Placed } from '../shapes/place';
import { grip } from './grips';

/** From a place in the box of a shape to one on the screen. */
export const shownIn =
  ({ box, rotation }: Placed, view: View) =>
  (place: Point): ScreenPoint =>
    toScreen(view, turned(add(box, place), middle(box), rotation));
/** A place on the sheet as one in the box of the shape. */
export const inBox = ({ box, rotation }: Placed, at: Point): Point =>
  minus(turned(at, middle(box), -rotation), box);

export type Widened = { readonly placed: Placed; readonly index: 'widths' };
type Widths = NonNullable<NonNullable<Look['border']>['widths']>;
export const widthsIn = ({ shape }: Placed): Widths =>
  canPaint(shape) && shape.look.stroke !== undefined ? (shape.look.border?.widths ?? []) : [];

/** So far beside the edge of the line the handles for its width stand, in pixels of the screen: some of it may have none. */
const BESIDE = 14;
/** A thin line would jump from nothing to all of its width within a pixel. */
const FINEST = 40;

type Spot = { readonly at: Point; readonly aside: Point };
/** The way of the line in the box of the shape: of several, the first. */
function wayOf(placed: Placed): Point[] {
  const [first] = strokesOf(shapePath(placed));
  return first === undefined ? [] : flattened(first);
}
const longOf = (way: readonly Point[]): number =>
  way.reduce((sum, at, i) => sum + distance(at, way[i + 1] ?? at), 0);
/** A place after such a part of the way, with the direction away from the shape, or into it for a line that lies inside. */
function spotAt(way: readonly Point[], part: number, isInside: boolean): Spot | undefined {
  let left = longOf(way) * part;
  const i = way.findIndex((at, k) => {
    const next = way[k + 1];
    if (next === undefined) return true;
    const long = distance(at, next);
    if (left <= long && long > 0) return true;
    left -= long;
    return false;
  });
  const isEnd = way[i + 1] === undefined;
  const [from, to] = [way[isEnd ? i - 1 : i], way[isEnd ? i : i + 1]];
  if (from === undefined || to === undefined) return undefined;
  const long = distance(from, to) || 1;
  const by = (isInside ? -1 : 1) / long;
  return {
    at: isEnd ? to : between(from, to, left / long),
    aside: { x: (to.y - from.y) * by, y: (from.x - to.x) * by },
  };
}
const far = ({ x, y }: Point, by: number): Point => ({ x: x * by, y: y * by });
/**
 * Whether the handle for a width stands in the shape: with a line that lies inside. Where a line comes back to its beginning,
 * both ends are at one place, and that of the last one stands on the other side.
 */
function facesIn({ shape }: Placed, way: readonly Point[], [at]: Widths[number]): boolean {
  const [first, last] = [way[0], way.at(-1)];
  const isBack = first !== undefined && last !== undefined && distance(first, last) === 0;
  return (shape.look.border?.place === 'inside') !== (at === 1 && isBack);
}
/** How wide the line is on one side of its way where it has all of its width. */
const halfOf = ({ shape: { look } }: Placed): number =>
  look.border?.place === undefined ? look.strokeWidth / 2 : look.strokeWidth;

const dot = (at: ScreenPoint, name: string, touch: boolean): Mark =>
  grip(
    at,
    { 'data-blend': name, style: 'cursor: move' },
    touch,
    mark('circle', { cx: at.x, cy: at.y, r: 5, 'data-part': 'handle' }),
  );

export function widthMarks({ placed }: Widened, view: View, touch: boolean): Mark[] {
  const [way, shown] = [wayOf(placed), shownIn(placed, view)];
  return widthsIn(placed).flatMap((stop, i) => {
    const [at, part] = stop;
    const spot = spotAt(way, at, facesIn(placed, way, stop));
    if (spot === undefined) return [];
    const edge = halfOf(placed) * part + BESIDE / view.scale;
    const [on, beside] = [shown(spot.at), shown(add(spot.at, far(spot.aside, edge)))];
    return [
      mark('path', {
        d: `M${on.x.toFixed(1)} ${on.y.toFixed(1)}L${beside.x.toFixed(1)} ${beside.y.toFixed(1)}`,
        'data-part': 'way',
      }),
      dot(on, `place ${String(i)}`, touch),
      dot(beside, `width ${String(i)}`, touch),
    ];
  });
}

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const tidied = (value: number): number => Math.round(value * 100) / 100;
/** Which part of the way comes nearest to a place. */
function partNear(way: readonly Point[], to: Point): number {
  let [along, nearest, found] = [0, Infinity, 0];
  way.forEach((from, i) => {
    const next = way[i + 1];
    if (next === undefined) return;
    const [step, off, long] = [minus(next, from), minus(to, from), distance(from, next)];
    const t = long === 0 ? 0 : within((off.x * step.x + off.y * step.y) / long ** 2, 0, 1);
    const away = distance(to, between(from, next, t));
    if (away < nearest) [nearest, found] = [away, along + long * t];
    along += long;
  });
  return found / (longOf(way) || 1);
}

/** The widths after a handle was pulled so far, both in the box of the shape. Nothing for another handle. */
export function widenedBy(
  placed: Placed,
  name: string,
  scale: number,
): ((by: Point) => Widths) | undefined {
  const [what, number] = name.split(' ');
  const [i, all, way] = [Number(number), widthsIn(placed), wayOf(placed)];
  const now = all[i];
  const spot = now && spotAt(way, now[0], facesIn(placed, way, now));
  if (now === undefined || spot === undefined) return undefined;
  const [at, part] = now;
  if (what === 'place')
    return (by) => {
      const to = tidied(partNear(way, add(spot.at, by)));
      return all.with(i, [within(to, all[i - 1]?.[0] ?? 0, all[i + 1]?.[0] ?? 1), part]);
    };
  const full = Math.max(halfOf(placed), FINEST / 2 / scale);
  return (by) => {
    const out = by.x * spot.aside.x + by.y * spot.aside.y;
    return all.with(i, [at, tidied(within(part + out / full, 0, WIDEST_PART))]);
  };
}
