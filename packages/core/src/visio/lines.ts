/** Connectors, and other shapes that go from one point to another. */
import type { ThingId } from '../brands';
import { add, distance, minus, type Point } from '../canvas/geometry';
import { newLine } from '../file/fresh';
import { withoutStraight } from '../lines/orthogonal';
import { besideLine, routeOf, type Find } from '../lines/route';
import type { About, End, Line } from '../model';
import { flattened, mapped, type Path } from '../shapes/path';
import { cornerOf, onPage, partOf, putter, type Frame } from './frames';
import type { Outline } from './geometry';
import { arrowsOf, lookOf, type Paints } from './look';
import type { Sheet } from './sheet';
import type { Written } from './text';

/** What an end of a line is fastened to: `isLoose` when to the whole shape, and not to a point on it. */
export type Fastened = { readonly to: string; readonly isLoose: boolean };
export type Fastenings = ReadonlyMap<string, { readonly from?: Fastened; readonly to?: Fastened }>;

export const isLineLike = (sheet: Sheet, outlines: readonly Outline[]): boolean => {
  const [only] = outlines;
  return (
    sheet.says('BeginX') &&
    sheet.says('EndX') &&
    only !== undefined &&
    outlines.length === 1 &&
    only.isDrawn &&
    only.path.filter(({ by }) => by === 'jump').length === 1 &&
    only.path.every(({ by }) => by !== 'close')
  );
};

const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.6;
const cornersIn = (path: Path): Point[] =>
  path.flatMap((move) => (move.by === 'close' ? [] : [move.to]));
const isSquare = (points: readonly Point[]): boolean =>
  points.every(({ x, y }, i) => {
    const before = points[i - 1];
    return before === undefined || near(before.x, x) || near(before.y, y);
  });
/** Straight pieces that are a hair off are made straight, so that no corner is left between them. */
function straightened(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  points.forEach(({ x, y }) => {
    const before = out.at(-1);
    out.push({
      x: before !== undefined && near(before.x, x) ? before.x : x,
      y: before !== undefined && near(before.y, y) ? before.y : y,
    });
  });
  return withoutStraight(out);
}

/** Points on a way that bends all along. */
const BENDS = 5;
type Way = {
  readonly points: readonly Point[];
  readonly route: Line['route'];
  readonly curved: boolean;
};
function wayOf(path: Path, isDirect: boolean): Way {
  const corners = cornersIn(path);
  const straight = withoutStraight(corners);
  const isCurve = path.length > 24 || path.some(({ by }) => by === 'curve');
  // A little arc is where the line jumps over another one
  if (isSquare(corners) && (corners.length > 2 || !isDirect))
    return { points: straightened(corners), route: 'orthogonal', curved: false };
  if (!isCurve || straight.length === 2)
    return { points: straight, route: 'straight', curved: false };
  const all = flattened(path);
  const points = Array.from({ length: BENDS + 2 }, (_, i) => {
    const at = Math.round((i / (BENDS + 1)) * (all.length - 1));
    return all[at] ?? { x: 0, y: 0 };
  });
  return { points, route: 'straight', curved: true };
}

export type LineParts = {
  readonly id: ThingId;
  readonly parent: ThingId;
  readonly sheet: Sheet;
  readonly outer: Frame;
  readonly outline: Outline;
  readonly written: Written | undefined;
  readonly about: About;
  readonly paints: Paints;
  readonly scale: number;
};
/** The shapes a line can be fastened to, by their numbers in the file. */
export type Targets = ReadonlyMap<string, { readonly id: ThingId; readonly frame: Frame }>;

const isMiddle = ({ x, y }: Point): boolean => {
  const [across, down] = [Math.abs(x - 0.5), Math.abs(y - 0.5)];
  return (
    (across < 0.02 && Math.abs(down - 0.5) < 0.02) || (down < 0.02 && Math.abs(across - 0.5) < 0.02)
  );
};

const rounding = (value: number): number => Math.round(value * 10_000) / 10_000;
const tidied = ({ x, y }: Point): Point => ({ x: rounding(x), y: rounding(y) });

type Made = { readonly line: Line; readonly points: readonly Point[] };
const lengthOf = (points: readonly Point[]): number =>
  points.reduce((sum, point, i) => sum + distance(point, points[i - 1] ?? point), 0);
/**
 * Our own way with right angles, when that is the one that the file has. Where it is another one, the line goes straight from
 * point to point, so that the drawing looks as it did.
 */
export function asInFile({ line, points }: Made, { outer }: LineParts, find: Find): Line {
  if (line.route === 'straight') return line;
  const corner = cornerOf(outer);
  const onSheet = (end: End): End =>
    end.point === undefined ? end : { ...end, point: add(end.point, corner) };
  const now = routeOf(
    {
      ...line,
      from: onSheet(line.from),
      to: onSheet(line.to),
      via: line.via.map((point) => add(point, corner)),
    },
    find,
  );
  const [first, last] = [points[0], points.at(-1)];
  const isSame =
    first !== undefined &&
    last !== undefined &&
    distance(now[0] ?? corner, first) < 3 &&
    distance(now.at(-1) ?? corner, last) < 3 &&
    Math.abs(lengthOf(now) - lengthOf(points)) < 6;
  return isSame ? line : { ...line, route: 'straight' };
}

/** Made once all shapes have their places, as it can be fastened to one that comes after it. */
export function lineFor(
  parts: LineParts,
  ends: ReturnType<Fastenings['get']>,
  targets: Targets,
): Made {
  const { sheet, outer, outline, scale, written, paints } = parts;
  const [width, height] = [sheet.number('Width'), sheet.number('Height')];
  const put = putter(sheet, outer, scale);
  const place = ({ x, y }: Point): Point =>
    onPage(outer, put({ x: x / scale, y: height - y / scale }));
  const path = mapped(outline.path, place);
  const style = sheet.number('ShapeRouteStyle');
  const isDirect = style === 2 || style === 16 || !(ends?.from ?? ends?.to);
  const { points, route, curved } = wayOf(path, isDirect);
  const corner = cornerOf(outer);
  const [first, last] = [points[0] ?? corner, points.at(-1) ?? corner];
  const endOf = (point: Point, fastened: Fastened | undefined): End => {
    const target = fastened === undefined ? undefined : targets.get(fastened.to);
    if (fastened === undefined || target === undefined)
      return { thing: undefined, at: undefined, point: tidied(minus(point, corner)) };
    const at = partOf(target.frame, point);
    const isFree =
      fastened.isLoose && (isMiddle(at) || (route === 'straight' && points.length === 2));
    return { thing: target.id, at: isFree ? undefined : tidied(at), point: undefined };
  };
  const line = newLine(parts.parent, endOf(first, ends?.from), endOf(last, ends?.to), route);
  const textCenter = onPage(
    outer,
    put({ x: sheet.number('TxtPinX', width / 2), y: sheet.number('TxtPinY', height / 2) }),
  );
  const away = minus(textCenter, besideLine(points, { x: 0, y: 0 }));
  const look = lookOf(sheet, paints, true);
  const made: Line = {
    ...line,
    ...parts.about,
    id: parts.id,
    via: points.slice(1, -1).map((point) => tidied(minus(point, corner))),
    curved,
    ...arrowsOf(sheet, paints),
    text: written?.text ?? [],
    textBy:
      written === undefined || distance(away, { x: 0, y: 0 }) < 2 ? line.textBy : tidied(away),
    look: { ...look, rounded: sheet.number('Rounding') > 0 },
    textLook: { ...line.textLook, ...written?.look, wraps: false, inset: line.textLook.inset },
  };
  return { line: made, points };
}
