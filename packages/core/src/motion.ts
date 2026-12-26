/** How a shape moves by itself while the screens are tried and slides are shown. Time is in milliseconds. */
import type { PassageEase } from './passage';

/**
 * What can change on the way: how far it is from where it is drawn, how many times as large it is, how many degrees it is
 * turned beside its own turn, and how much of its own opacity it has. All of them are as drawn where nothing is said.
 */
export const MOTION_WAYS = ['x', 'y', 'scale', 'turn', 'opacity'] as const;
export type MotionWay = (typeof MOTION_WAYS)[number];
export const REST: Readonly<Record<MotionWay, number>> = {
  x: 0,
  y: 0,
  scale: 1,
  turn: 0,
  opacity: 1,
};
export type MotionKey = {
  readonly at: number;
  readonly to: number;
  /** How the speed goes on the way to it. Left out, it is `out`. */
  readonly ease?: PassageEase | undefined;
};
export type MotionKeys = Readonly<Partial<Record<MotionWay, readonly MotionKey[]>>>;
export const MOTION_AGAIN = ['loop', 'back'] as const;
export type Motion = {
  /** How long it takes. */
  readonly length: number;
  /** From the beginning again and again, or there and back. Left out, it goes once and stays as it is at the end. */
  readonly again?: (typeof MOTION_AGAIN)[number] | undefined;
  /** In the order of time. Before the first and after the last, nothing changes. */
  readonly keys: MotionKeys;
};
export type MotionAgain = NonNullable<Motion['again']>;
export const MOTION_TIME = 2000;
export const LONGEST_MOTION = 60_000;
const SHORTEST = 50;
/** So many keys for one of the ways are more than anybody sets by hand. */
const MOST_KEYS = 500;

/** The two points of the curve of each, as `cubic-bezier()` of CSS has them. */
export const EASE_CURVES: Readonly<Record<PassageEase, readonly [number, number, number, number]>> =
  {
    out: [0, 0, 0.58, 1],
    in: [0.42, 0, 1, 1],
    both: [0.42, 0, 0.58, 1],
    even: [0, 0, 1, 1],
    spring: [0.34, 1.56, 0.64, 1],
  };
const along = (a: number, b: number, t: number): number =>
  3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
/** How far it is after a part of the time, from 0 to 1. */
export function eased(ease: PassageEase, share: number): number {
  if (ease === 'even' || share <= 0 || share >= 1) return Math.min(1, Math.max(0, share));
  const [x1, y1, x2, y2] = EASE_CURVES[ease];
  let [low, high] = [0, 1];
  // oxlint-disable-next-line no-restricted-syntax -- halves the way until the time on the curve is found
  for (let i = 0; i < 24; i += 1) {
    const middle = (low + high) / 2;
    if (along(x1, x2, middle) < share) low = middle;
    else high = middle;
  }
  return along(y1, y2, (low + high) / 2);
}

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const LIMITS: Readonly<Record<MotionWay, readonly [number, number]>> = {
  x: [-100_000, 100_000],
  y: [-100_000, 100_000],
  // Nothing at all has no size to draw
  scale: [0.01, 100],
  turn: [-36_000, 36_000],
  opacity: [0, 1],
};
/** The value as it can be set. */
export const soundValue = (way: MotionWay, value: number): number =>
  Math.round(within(value, ...LIMITS[way]) * 1000) / 1000;
const soundTime = (time: number, length: number): number => Math.round(within(time, 0, length));

/** Whatever a file or a field says: in order, one key at a time, within the time. Nothing when no key is left. */
export function soundMotion({ length, again, keys }: Motion): Motion | undefined {
  const whole = soundTime(Math.max(SHORTEST, length), LONGEST_MOTION);
  const sound = MOTION_WAYS.flatMap((way) => {
    const byTime = new Map(
      (keys[way] ?? []).map(({ at, to, ease }): [number, MotionKey] => {
        const time = soundTime(at, whole);
        return [time, { at: time, to: soundValue(way, to), ...(ease && { ease }) }];
      }),
    );
    const own = [...byTime.values()].toSorted((a, b) => a.at - b.at).slice(0, MOST_KEYS);
    return own.length === 0 ? [] : [[way, own] as const];
  });
  if (sound.length === 0) return undefined;
  return { length: whole, ...(again && { again }), keys: Object.fromEntries(sound) };
}

/** Where the clock of the motion is, a while after it began. */
export function clockOf({ length, again }: Motion, time: number): number {
  if (time <= 0) return 0;
  if (again === undefined) return Math.min(length, time);
  if (again === 'loop') return time % length;
  const round = time % (2 * length);
  return round > length ? 2 * length - round : round;
}
/** What one of the ways is at a time of the clock. */
export function valueAt(way: MotionWay, keys: readonly MotionKey[] | undefined, clock: number) {
  const next = keys?.findIndex(({ at }) => at > clock) ?? -1;
  const [before, after] = next === -1 ? [keys?.at(-1)] : [keys?.[next - 1], keys?.[next]];
  if (before === undefined || after === undefined) return (before ?? after)?.to ?? REST[way];
  const share = eased(after.ease ?? 'out', (clock - before.at) / (after.at - before.at));
  return soundValue(way, before.to + (after.to - before.to) * share);
}
export type Moved = Readonly<Record<MotionWay, number>>;
/** All of them, a while after it began. */
export function movedAt(motion: Motion, time: number): Moved {
  // What never ends has no last picture
  if (time === Infinity && motion.again !== undefined) return REST;
  const clock = clockOf(motion, time);
  const at = (way: MotionWay): number => valueAt(way, motion.keys[way], clock);
  return { x: at('x'), y: at('y'), scale: at('scale'), turn: at('turn'), opacity: at('opacity') };
}
export const isRest = (moved: Moved): boolean =>
  MOTION_WAYS.every((way) => moved[way] === REST[way]);

const greatest = (a: number, b: number): number => (b === 0 ? a : greatest(b, a % b));
/** After how long all of them are as at the beginning again, or stand still. `Infinity` when they never meet. */
export function roundOf(motions: readonly Motion[]): number {
  return motions.reduce((all, { length, again }) => {
    if (again === undefined) return Math.max(all, length);
    const round = again === 'back' ? 2 * length : length;
    return all === 0 ? round : (all / greatest(all, round)) * round;
  }, 0);
}
/** Whether all of them stand still by then. */
export const isOver = (motions: readonly Motion[], time: number): boolean =>
  motions.every(({ again, length }) => again === undefined && time >= length);

/** With another value at a time of the clock. What it was before goes on to the key after it. */
export function withKey(motion: Motion, way: MotionWay, key: MotionKey): Motion {
  const now = motion.keys[way] ?? [];
  const known = now.find(({ at }) => at === key.at);
  // The first one that is set later has something to begin from
  const start = now.length === 0 && key.at > 0 ? [{ at: 0, to: REST[way] }] : [];
  const next = { ...known, ...key };
  const others = now.filter(({ at }) => at !== key.at);
  const keys = [...start, ...others, next].toSorted((a, b) => a.at - b.at);
  return { ...motion, keys: { ...motion.keys, [way]: keys } };
}

/** Some that are often wanted. Each lasts for a moment, and ends as it is drawn, or goes on. */
export const MOTION_KINDS = ['appear', 'rise', 'grow', 'turn', 'pulse', 'sway'] as const;
export type MotionKind = (typeof MOTION_KINDS)[number];
const MOMENT = 600;
export function motionLike(kind: MotionKind, length = MOTION_TIME): Motion {
  const moment = Math.min(MOMENT, length);
  const shown = [
    { at: 0, to: 0 },
    { at: moment, to: 1 },
  ];
  const kinds: Readonly<Record<MotionKind, Pick<Motion, 'keys' | 'again'>>> = {
    appear: { keys: { opacity: shown } },
    rise: {
      keys: {
        y: [
          { at: 0, to: 40 },
          { at: moment, to: 0 },
        ],
        opacity: shown,
      },
    },
    grow: {
      keys: {
        scale: [
          { at: 0, to: 0.5 },
          { at: moment, to: 1, ease: 'spring' },
        ],
        opacity: shown,
      },
    },
    turn: {
      again: 'loop',
      keys: {
        turn: [
          { at: 0, to: 0 },
          { at: length, to: 360, ease: 'even' },
        ],
      },
    },
    pulse: {
      again: 'back',
      keys: {
        scale: [
          { at: 0, to: 1 },
          { at: length, to: 1.1, ease: 'both' },
        ],
      },
    },
    sway: {
      again: 'back',
      keys: {
        x: [
          { at: 0, to: 0 },
          { at: length, to: 40, ease: 'both' },
        ],
      },
    },
  };
  return { length, ...kinds[kind] };
}
