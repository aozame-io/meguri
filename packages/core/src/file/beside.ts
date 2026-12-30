/** Finds the place for one new shape among those that are there: near what it is joined with, and off everything else. */
import {
  boxAround,
  cornersOf,
  grow,
  middle,
  overlaps,
  type Box,
  type Point,
} from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { goesOver } from '../draw/crossing';
import type { Direction } from '../written/sketch';

/** What the new one is joined with. */
export type Joined = {
  readonly box: Box;
  /** Where the line ends, which may be on something inside of it. */
  readonly aim: Point;
  /** Whether the line leads from it to the new one. */
  readonly isBefore: boolean;
};
export type Around = {
  /** What is taken, with the names below the pictures. */
  readonly taken: readonly Box[];
  /** The ways of the lines that are there. */
  readonly lines: readonly (readonly Point[])[];
  /** What it should stay in. */
  readonly within: Box | undefined;
};

type Asked = {
  readonly way: Direction;
  readonly room: Box;
  readonly faultsAt: (box: Box) => number;
};

/** From one that is there to one that is put beside it, and the least that has to be left. */
const GAP = 60;
const LEAST = 10;
const SEEN = 45;
const STEP = 10;
/** So many places are tried each way at most. */
const TRIES = 80;
/** What each fault costs, in units of the way that the lines get longer. */
const COST = {
  tight: 3,
  bend: 25,
  back: 300,
  over: 200,
  onLine: 150,
  meets: 40,
  outside: 400,
  fault: 500,
};
/** So many places are looked at as they would be drawn, and so far from each other. */
const CHOICES = 60;
const APART = 20;

const turnedBox = ({ x, y, width, height }: Box): Box => ({
  x: y,
  y: x,
  width: height,
  height: width,
});
const turnedPoint = ({ x, y }: Point): Point => ({ x: y, y: x });
/** Numbers from `from` to `to`, not more than there is time for. */
function numbers(from: number, to: number): number[] {
  const step = Math.max(STEP, Math.ceil((to - from) / TRIES));
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
}

/** The way that a line will take, about: out, across in the middle, and in. */
function wayTo({ box, aim, isBefore }: Joined, to: Box): Point[] {
  const start = { x: isBefore ? box.x + box.width : box.x, y: aim.y };
  const end = { x: isBefore ? to.x : to.x + to.width, y: middle(to).y };
  const half = (start.x + end.x) / 2;
  return [start, { x: half, y: start.y }, { x: half, y: end.y }, end];
}
const isMeeting = (a: readonly Point[], b: readonly Point[]): boolean =>
  a.slice(1).some((point, i) => {
    const piece = boxAround([a[i] ?? point, point]);
    return piece !== undefined && goesOver(b, grow(piece, 3));
  });

/** How much is missing to a line that can be seen, with its arrowhead and a word on it. */
function tightness(a: Box, b: Box): number {
  const across = Math.max(a.x - b.x - b.width, b.x - a.x - a.width);
  const down = Math.max(a.y - b.y - b.height, b.y - a.y - a.height);
  return Math.max(0, SEEN - Math.max(across, down));
}

type Tried = { readonly box: Box; readonly cost: number };
/** Those that are cheap, and not beside each other: what is wrong in one place is mostly wrong next to it too. */
function apart(all: readonly Tried[]): Tried[] {
  const found: Tried[] = [];
  all.forEach((one) => {
    const isNew = ({ box: { x, y } }: Tried): boolean =>
      Math.max(Math.abs(x - one.box.x), Math.abs(y - one.box.y)) >= APART;
    if (found.length < CHOICES && found.every(isNew)) found.push(one);
  });
  return found;
}

/** The places from the best on, as if all lines led to the right. */
function best(
  size: Size,
  joined: readonly Joined[],
  { taken, lines, within }: Around,
  room: Box,
): Tried[] {
  const { width, height } = size;
  const costOf = (box: Box): number => {
    const own = { x: box.x + room.x, y: box.y + room.y, width: room.width, height: room.height };
    if (taken.some((one) => overlaps(grow(one, LEAST), own))) return Infinity;
    // A frame grows to the right and down only
    if (within !== undefined && (own.x < within.x || own.y < within.y)) return Infinity;
    const near = joined.map((one) => {
      const gap = one.isBefore ? box.x - one.box.x - one.box.width : one.box.x - box.x - width;
      const aside = Math.abs(middle(box).y - one.aim.y);
      const way = wayTo(one, box);
      const over = taken.filter((other) => !overlaps(other, one.box) && goesOver(way, other));
      return (
        (gap < 0 ? COST.back - gap : gap < GAP ? (GAP - gap) ** 2 / GAP : gap - GAP) +
        aside +
        tightness(box, one.box) * COST.tight +
        (aside > 1 ? COST.bend : 0) +
        over.length * COST.over +
        lines.filter((line) => isMeeting(way, line)).length * COST.meets
      );
    });
    const isOut =
      within !== undefined &&
      (own.x + own.width > within.x + within.width ||
        own.y + own.height > within.y + within.height);
    return (
      near.reduce((sum, one) => sum + one, 0) +
      lines.filter((line) => goesOver(line, grow(own, LEAST / 2))).length * COST.onLine +
      (isOut ? COST.outside : 0)
    );
  };
  const all = boxAround(joined.flatMap(({ box }) => cornersOf(box)));
  if (all === undefined) return [];
  const [first, last] = [joined.find((one) => one.isBefore), joined.find((one) => !one.isBefore)];
  const xs = [
    ...joined.map(({ box, isBefore }) =>
      isBefore ? box.x + box.width + GAP : box.x - GAP - width,
    ),
    ...(first && last ? [(first.box.x + first.box.width + last.box.x - width) / 2] : []),
    ...numbers(all.x - width - 2 * GAP, all.x + all.width + 2 * GAP),
  ];
  const reach = 2 * height + 4 * GAP;
  const ys = [
    ...joined.map(({ aim }) => aim.y - height / 2),
    ...numbers(all.y - reach, all.y + all.height + reach),
  ];
  const tried = xs.flatMap((x) =>
    ys.map((y) => {
      const box = { x: Math.round(x), y: Math.round(y), width, height };
      return { box, cost: costOf(box) };
    }),
  );
  // Of two that are as good, the one that is further down, as what is added mostly is
  return apart(
    tried
      .filter(({ cost }) => cost !== Infinity)
      .toSorted((a, b) => Math.round(a.cost) - Math.round(b.cost) || b.box.y - a.box.y),
  );
}

/**
 * `room` is what the new one takes up with its name, counted from its own corner. `faultsAt` says how much could not be
 * read with it there. Nothing where there is no place near.
 */
export function besideJoined(
  size: Size,
  joined: readonly Joined[],
  around: Around,
  { way, room, faultsAt }: Asked,
): Box | undefined {
  // Those that lead back are those that lead on, seen from the other end
  const isBack = way === 'left' || way === 'up';
  const all = isBack
    ? joined.map(({ box, aim, isBefore }) => ({ box, aim, isBefore: !isBefore }))
    : joined;
  const cheapest = (tried: readonly Tried[]): Box | undefined => {
    let least: Tried | undefined;
    // oxlint-disable-next-line no-restricted-syntax -- drawing it is slow, so it stops where no other place can be better
    for (const { box, cost } of tried) {
      if (least !== undefined && cost >= least.cost) break;
      const whole = cost + faultsAt(box) * COST.fault;
      if (least === undefined || whole < least.cost) least = { box, cost: whole };
    }
    return least?.box;
  };
  if (way === 'right' || way === 'left') return cheapest(best(size, all, around, room));
  const found = best(
    { width: size.height, height: size.width },
    all.map(({ box, aim, isBefore }) => ({
      box: turnedBox(box),
      aim: turnedPoint(aim),
      isBefore,
    })),
    {
      taken: around.taken.map(turnedBox),
      lines: around.lines.map((line) => line.map(turnedPoint)),
      within: around.within && turnedBox(around.within),
    },
    turnedBox(room),
  );
  return cheapest(found.map(({ box, cost }) => ({ box: turnedBox(box), cost })));
}
