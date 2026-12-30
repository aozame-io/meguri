/** Lines as from a hand: wider in some places, drawn with a brush, or not quite straight. Each is a filled form. */
import type { Border, Brush, HandLine } from '../border';
import { add, between, distance, minus, type Point } from '../canvas/geometry';
import type { Look } from '../look';
import { outlineOf, type Dab } from '../shapes/brushStroke';
import { CLOSE, ellipse, flattened, strokesOf, type Path } from '../shapes/path';
import { chance } from './chance';

/** More places than that along a line, or more grains in it, slow the drawing down. */
const [PLACES, GRAINS] = [1500, 3000];

/** A place along the line, with the direction to the side there. */
type Spot = { readonly at: Point; readonly aside: Point; readonly along: number };
type Run = {
  readonly spots: readonly Spot[];
  readonly long: number;
  /** It comes back to where it began. */
  readonly isRing: boolean;
};

/** Between -1 and 1, and never far from what it is close by. After `round` waves it comes back to the beginning. */
function wave(at: number, seed: number, round = Infinity): number {
  const from = Math.floor(at);
  const t = at - from;
  const value = (i: number): number =>
    chance(Number.isFinite(round) ? i % round : i, seed, 7) * 2 - 1;
  return value(from) + (value(from + 1) - value(from)) * t * t * (3 - 2 * t);
}

/** Puts the direction to the side at each place, of the way from the one before to the next. */
function run(points: readonly Point[], isRing: boolean): Run {
  let along = 0;
  const last = points.length - 1;
  const spots = points.map((at, i): Spot => {
    const before = points[i - 1] ?? (isRing ? points[last - 1] : at) ?? at;
    const after = points[i + 1] ?? (isRing ? points[1] : at) ?? at;
    along += i === 0 ? 0 : distance(before, at);
    const way = minus(after, before);
    const by = Math.hypot(way.x, way.y) || 1;
    return { at, aside: { x: -way.y / by, y: way.x / by }, along };
  });
  return { spots, long: along, isRing };
}

/** Places that are so far from each other, and all corners. */
function everyStep(points: readonly Point[], step: number): Point[] {
  return points.flatMap((point, i) => {
    const next = points[i + 1];
    if (next === undefined) return [point];
    const count = Math.max(1, Math.round(distance(point, next) / step));
    return Array.from({ length: count }, (_, j) => between(point, next, j / count));
  });
}

function wavered(
  { spots, long, isRing }: Run,
  { far, often }: NonNullable<HandLine['waver']>,
): Run {
  const round = isRing ? Math.max(2, Math.round(long / often)) : Infinity;
  const each = isRing ? long / round : often;
  const moved = spots.map(({ at, aside, along }) => {
    const by = far * wave(along / each, 3, round);
    return add(at, { x: aside.x * by, y: aside.y * by });
  });
  return run(moved, isRing);
}

/** The parts of a line that its dashes leave. */
function dashedRuns({ spots, long, isRing }: Run, dash: readonly number[]): Run[] {
  const whole = dash.reduce((sum, one) => sum + one, 0);
  if (whole <= 0) return [{ spots, long, isRing }];
  const lengths = dash.length % 2 === 0 ? dash : [...dash, ...dash];
  const round = lengths.reduce((sum, one) => sum + one, 0);
  /** Which dash a place is in, and nothing in a gap. */
  const dashAt = (along: number): number | undefined => {
    let left = along % round;
    const i = lengths.findIndex((length) => {
      if (left < length) return true;
      left -= length;
      return false;
    });
    return i % 2 === 0 ? Math.floor(along / round) * lengths.length + i : undefined;
  };
  const runs = new Map<number, Spot[]>();
  spots.forEach((spot) => {
    const dashed = dashAt(spot.along);
    if (dashed !== undefined) runs.set(dashed, [...(runs.get(dashed) ?? []), spot]);
  });
  return [...runs.values()].map((some) => ({ spots: some, long, isRing: false }));
}

/** How wide the line is after such a part of it, in parts of its width. */
export function wideAt(widths: Border['widths'], part: number): number {
  if (widths === undefined) return 1;
  const next = widths.findIndex(([at]) => at >= part);
  const [after, before] = [widths[next], widths[next - 1]];
  if (after === undefined) return widths.at(-1)?.[1] ?? 1;
  if (before === undefined || after[0] === before[0]) return after[1];
  const t = (part - before[0]) / (after[0] - before[0]);
  return before[1] + (after[1] - before[1]) * t * t * (3 - 2 * t);
}

const polygon = (points: readonly Point[]): Path =>
  points.length < 3
    ? []
    : [
        ...points.map((to, i) => ({ by: i === 0 ? ('jump' as const) : ('line' as const), to })),
        CLOSE,
      ];

/** The form around a run, so wide on both sides at each place. Its ends are cut off unless they are round. */
function around(
  { spots, isRing }: Run,
  half: (spot: Spot, i: number) => number,
  isRound: boolean,
): Path {
  const sides = spots.map((spot, i) => {
    const by = half(spot, i);
    const aside = { x: spot.aside.x * by, y: spot.aside.y * by };
    return { one: add(spot.at, aside), other: minus(spot.at, aside) };
  });
  const [ones, others] = [
    sides.map(({ one }) => one),
    sides.map(({ other }) => other).toReversed(),
  ];
  if (isRing) return [...polygon(ones), ...polygon(others)];
  if (!isRound) return polygon([...ones, ...others]);
  const dabs = spots.map((spot, i): Dab => ({ at: spot.at, half: half(spot, i) }));
  return polygon(outlineOf(dabs) ?? []);
}

type Stroke = {
  readonly run: Run;
  readonly wide: (spot: Spot) => number;
  readonly isRound: boolean;
};
const beside = ({ spots, isRing }: Run, by: (spot: Spot) => number): Run =>
  run(
    spots.map((spot) => add(spot.at, { x: spot.aside.x * by(spot), y: spot.aside.y * by(spot) })),
    isRing,
  );
/** Parts of a run where something holds, each with at least two places. */
function where({ spots, long }: Run, holds: (spot: Spot) => boolean): Run[] {
  const runs: Spot[][] = [[]];
  spots.forEach((spot) => {
    if (holds(spot)) runs.at(-1)?.push(spot);
    else if (runs.at(-1)?.length !== 0) runs.push([]);
  });
  return runs
    .filter((some) => some.length > 1)
    .map((some) => ({ spots: some, long, isRing: false }));
}

const grain = (i: number, which: number): number => chance(i, which, 11);
/** Small grains around the line, `spread` widths of it away at most. */
function grains(
  { run: { spots, long }, wide }: Stroke,
  size: number,
  density: number,
  isLoose: boolean,
): Path {
  const most = Math.max(...spots.map(wide));
  const count = Math.min(GRAINS, Math.round((long * most * density) / (size * size)));
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const spot = spots[Math.floor(grain(i, 1) * spots.length)];
    if (spot === undefined) return [];
    // Loose ones lie closer together in the middle, and some of them far away
    const off = isLoose ? grain(i, 2) + grain(i, 3) + grain(i, 4) - 1.5 : grain(i, 2) - 0.5;
    const by = off * (isLoose ? wide(spot) : Math.max(0, wide(spot) - size));
    const along = (grain(i, 5) - 0.5) * size * 2;
    const middle = add(spot.at, {
      x: spot.aside.x * by + spot.aside.y * along,
      y: spot.aside.y * by - spot.aside.x * along,
    });
    const reach = (size / 2) * (0.5 + grain(i, 6));
    const turned = grain(i, 7) * Math.PI;
    return polygon(
      [0, 1, 2, 3].map((corner) => {
        const angle = turned + (corner * Math.PI) / 2;
        const out = reach * (0.7 + 0.6 * grain(i, 8 + corner));
        return { x: middle.x + Math.cos(angle) * out, y: middle.y + Math.sin(angle) * out };
      }),
    );
  });
}

const BRUSHED: Readonly<Record<Brush, (stroke: Stroke, width: number) => Path>> = {
  ink: ({ run: whole, wide }, width) =>
    around(
      whole,
      (spot) => (wide(spot) / 2) * (0.78 + 0.22 * wave(spot.along / (width * 2 + 4), 1)),
      true,
    ),
  pencil: ({ run: whole, wide }, width) =>
    [0, 1, 2].flatMap((i) =>
      around(
        beside(
          { ...whole, isRing: false },
          (spot) => wide(spot) * 0.38 * wave(spot.along / (width * 4 + 12), i + 20),
        ),
        (spot) => wide(spot) * (0.1 + 0.05 * wave(spot.along / (width + 3), i + 30)),
        true,
      ),
    ),
  dry: ({ run: whole, wide }, width) => {
    const count = Math.min(16, Math.max(4, Math.round(width / 1.5)));
    return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
      const off = (i + 0.5) / count - 0.5;
      // A hair at the edge touches the paper less often
      const least = -0.55 + Math.abs(off) * 0.9;
      const hair = beside({ ...whole, isRing: false }, (spot) => off * wide(spot));
      return where(hair, ({ along }) => wave(along / (width * 3 + 10), i + 40) > least).flatMap(
        (part) =>
          around(
            part,
            (spot) => (wide(spot) / count) * (0.5 + 0.25 * wave(spot.along / 9, i + 60)),
            true,
          ),
      );
    });
  },
  chalk: (stroke, width) => grains(stroke, Math.max(0.9, width / 9), 1.1, false),
  spray: (stroke, width) => grains(stroke, Math.max(0.8, width / 14), 0.35, true),
  beads: ({ run: { spots, long }, wide }, width) => {
    const count = Math.max(1, Math.round(long / (width * 1.5)));
    return Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * long).flatMap((along) => {
      const next = spots.findIndex((one) => one.along >= along);
      const spot = spots[next];
      if (spot === undefined) return [];
      const before = spots[next - 1] ?? spot;
      const step = spot.along - before.along;
      const at = between(before.at, spot.at, step === 0 ? 0 : (along - before.along) / step);
      const size = wide(spot);
      return ellipse(at.x - size / 2, at.y - size / 2, size, size);
    });
  },
};

/** All of the line as one filled form, also where only a side of the edge has it. */
export function handLine(path: Path, look: Look): Path {
  const { widths, brush, waver, cap, place } = look.border ?? {};
  const isSided = place !== undefined && path.at(-1)?.by === 'close';
  const width = look.strokeWidth * (isSided ? 2 : 1);
  const by = look.dashStays === true ? 1 : Math.max(1, look.strokeWidth);
  const dash = look.dash.map((length) => length * by);
  if (width <= 0) return [];
  return strokesOf(path).flatMap((stroke) => {
    const straight = flattened(stroke);
    const length = straight.reduce((sum, at, i) => sum + distance(at, straight[i + 1] ?? at), 0);
    if (length === 0) return [];
    const step = Math.max(length / PLACES, Math.min(3, Math.max(1, width / 3)));
    const isRing = stroke.at(-1)?.by === 'close';
    const plain = run(everyStep(straight, step), isRing);
    const whole = waver === undefined ? plain : wavered(plain, waver);
    const wide = ({ along }: Spot): number => width * wideAt(widths, along / whole.long);
    // Where the ends of a ring are not as wide as each other, it has ends
    const isEven = wideAt(widths, 0) === wideAt(widths, 1);
    return dashedRuns({ ...whole, isRing: isRing && isEven }, dash).flatMap((part) => {
      const drawn = { run: part, wide, isRound: cap === 'round' };
      return brush === undefined
        ? around(part, (spot) => wide(spot) / 2, drawn.isRound)
        : BRUSHED[brush](drawn, width);
    });
  });
}
