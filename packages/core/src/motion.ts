/** How a shape moves by itself while the screens are tried and slides are shown. Time is in milliseconds. */
import { eased, type Ease } from './ease';
import { FARTHEST_TILT } from './tilt';

/**
 * What can change on the way: how far it is from where it is drawn, how many times as large it is, how many degrees it is
 * turned beside its own turn, how much of its own opacity it has, how much of its line is drawn, and how it is turned in space (tilt.ts). All of them are as drawn where nothing is said.
 */
export const MOTION_WAYS = [
  'x',
  'y',
  'scale',
  'turn',
  'opacity',
  'drawn',
  'tiltX',
  'tiltY',
  'depth',
] as const;
/** Those that a line has: its place is that of what it joins. */
export const LINE_WAYS: readonly MotionWay[] = ['opacity', 'drawn'];
export type MotionWay = (typeof MOTION_WAYS)[number];
export const REST: Readonly<Record<MotionWay, number>> = {
  x: 0,
  y: 0,
  scale: 1,
  turn: 0,
  opacity: 1,
  drawn: 1,
  tiltX: 0,
  tiltY: 0,
  depth: 0,
};
export type MotionKey = {
  readonly at: number;
  readonly to: number;
  /** How the speed goes on the way to it. Left out, it is `out`. */
  readonly ease?: Ease | undefined;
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

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const LIMITS: Readonly<Record<MotionWay, readonly [number, number]>> = {
  x: [-100_000, 100_000],
  y: [-100_000, 100_000],
  // Nothing at all has no size to draw
  scale: [0.01, 100],
  turn: [-36_000, 36_000],
  opacity: [0, 1],
  drawn: [0, 1],
  tiltX: [-36_000, 36_000],
  tiltY: [-36_000, 36_000],
  depth: [-FARTHEST_TILT, FARTHEST_TILT],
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
        return [time, { at: time, to: soundValue(way, to), ...(ease !== undefined && { ease }) }];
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
  return {
    x: at('x'),
    y: at('y'),
    scale: at('scale'),
    turn: at('turn'),
    opacity: at('opacity'),
    drawn: at('drawn'),
    tiltX: at('tiltX'),
    tiltY: at('tiltY'),
    depth: at('depth'),
  };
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
export const MOTION_KINDS = [
  'appear',
  'rise',
  'slide',
  'drop',
  'flip',
  'grow',
  'draw',
  'vanish',
  'turn',
  'pulse',
  'sway',
  'shake',
  'blink',
] as const;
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
    slide: {
      keys: {
        x: [
          { at: 0, to: -80 },
          { at: moment, to: 0 },
        ],
        opacity: shown,
      },
    },
    drop: {
      keys: {
        // Down, up again a little, and down
        y: [
          { at: 0, to: -80 },
          { at: Math.round(moment * 0.5), to: 0, ease: 'in' },
          { at: Math.round(moment * 0.75), to: -20, ease: 'out' },
          { at: moment, to: 0, ease: 'in' },
        ],
        opacity: [
          { at: 0, to: 0 },
          { at: Math.round(moment * 0.3), to: 1 },
        ],
      },
    },
    flip: {
      keys: {
        tiltY: [
          { at: 0, to: -90 },
          { at: moment, to: 0 },
        ],
      },
    },
    draw: {
      keys: {
        drawn: [
          { at: 0, to: 0 },
          { at: length, to: 1, ease: 'both' },
        ],
      },
    },
    vanish: {
      keys: {
        opacity: [
          { at: length - moment, to: 1 },
          { at: length, to: 0 },
        ],
      },
    },
    shake: {
      again: 'loop',
      keys: {
        turn: [0, 6, -6, 4, -4, 0].map((to, i) => ({ at: (moment * i) / 5, to, ease: 'both' })),
      },
    },
    blink: {
      again: 'back',
      keys: {
        opacity: [
          { at: 0, to: 1 },
          { at: length, to: 0.2, ease: 'both' },
        ],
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
/** Those that a line can have, too. */
export const LINE_KINDS: readonly MotionKind[] = MOTION_KINDS.filter((kind) =>
  Object.keys(motionLike(kind).keys).every((way) => LINE_WAYS.some((one) => one === way)),
);
