/** A shape that is drawn again and again, with all that lies in it: in rows, or around a ring. Only the first one is there. */
import type { Point } from './canvas/geometry';

export type RowRepeat = {
  readonly how: 'rows';
  /** How many are beside each other, and how many below each other, with the first. */
  readonly across: number;
  readonly down: number;
  /** The room between two of them. Less than 0, they lie on each other. */
  readonly gapX: number;
  readonly gapY: number;
  /** How far each is turned against the one before, in degrees. Left out, not at all. */
  readonly turn?: number | undefined;
  /** How large each is, in parts of the one before. Left out, equally large. */
  readonly size?: number | undefined;
};
export type RingRepeat = {
  readonly how: 'ring';
  readonly count: number;
  /** From the middle of the first one down to the middle of the ring. */
  readonly radius: number;
  /** They stay upright, in place of turning with the ring. */
  readonly upright?: true | undefined;
};
export type Repeat = RowRepeat | RingRepeat;

/** More of them than that in a row or a ring slow the drawing down. */
export const MOST_REPEATS = 100;
export const FARTHEST_REPEAT = 10_000;
/** All together, in rows and columns. */
const ALL = 1000;
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
const counted = (value: number, most = MOST_REPEATS): number =>
  within(Math.round(value), 1, Math.max(1, most));
const far = (value: number): number => within(value, -FARTHEST_REPEAT, FARTHEST_REPEAT);

/** Within limits. Nothing when it would only be there once. */
export function soundRepeat(repeat: Repeat | undefined): Repeat | undefined {
  if (repeat === undefined) return undefined;
  if (repeat.how === 'ring') {
    const { radius, upright } = repeat;
    const count = counted(repeat.count);
    return count < 2
      ? undefined
      : { how: 'ring', count, radius: far(radius), ...(upright === true ? { upright } : {}) };
  }
  const { gapX, gapY, turn = 0, size = 1 } = repeat;
  const across = counted(repeat.across);
  const down = counted(repeat.down, Math.floor(ALL / across));
  if (across * down < 2) return undefined;
  return {
    how: 'rows',
    across,
    down,
    gapX: far(gapX),
    gapY: far(gapY),
    ...(turn === 0 ? {} : { turn: within(turn, -360, 360) }),
    ...(size === 1 ? {} : { size: within(size, 0.1, 2) }),
  };
}

/** Where one of the others stands: moved, turned around a point and pulled larger from there. */
export type Again = {
  readonly by: Point;
  readonly around: Point;
  readonly turn: number;
  readonly size: number;
};
/** All but the first one, for a thing that takes up such a box. The later ones are in front. */
export function againOf(
  repeat: Repeat,
  { x, y, width, height }: { x: number; y: number; width: number; height: number },
): Again[] {
  const middle = { x: x + width / 2, y: y + height / 2 };
  if (repeat.how === 'ring') {
    const { count, radius, upright } = repeat;
    const around = { x: middle.x, y: middle.y + radius };
    return Array.from({ length: count - 1 }, (_, i): Again => {
      const turn = ((i + 1) * 360) / count;
      const angle = (turn * Math.PI) / 180;
      const by = { x: radius * Math.sin(angle), y: radius * (1 - Math.cos(angle)) };
      return upright === true
        ? { by, around: middle, turn: 0, size: 1 }
        : { by: { x: 0, y: 0 }, around, turn, size: 1 };
    });
  }
  const { across, down, gapX, gapY, turn = 0, size = 1 } = repeat;
  return Array.from({ length: across * down - 1 }, (_, i): Again => {
    const [column, row] = [(i + 1) % across, Math.floor((i + 1) / across)];
    return {
      by: { x: column * (width + gapX), y: row * (height + gapY) },
      around: middle,
      turn: (turn * (i + 1)) % 360,
      size: size ** (i + 1),
    };
  });
}
