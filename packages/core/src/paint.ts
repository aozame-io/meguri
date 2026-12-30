/** Paints of a shape over its fill: colors that turn into others, and patterns. The first lies at the bottom. */
import type { Color } from './brands';
import type { Hideable } from './layered';
import type { Shape } from './model';
import { isBare } from './shapes/forms';
import { isLane } from './shapes/lanes';
import { CELL, TABLE } from './shapes/tables';

const BLENDS = ['linear', 'radial', 'conic', 'diamond'] as const;
const PATTERNS = ['dots', 'lines', 'grid', 'checks', 'grain'] as const;
export const PAINT_KINDS = [...BLENDS, ...PATTERNS, 'picture', 'color'] as const;
export const PAINT_FITS = ['whole', 'stretch', 'tile'] as const;
export type PaintKind = (typeof PAINT_KINDS)[number];
/** A color, and where it is on the way from 0 to 1. */
export type Stop = {
  readonly at: number;
  readonly color: Color;
  /** From 0 to 1. Left out, nothing is seen through it. */
  readonly opacity?: number | undefined;
};
export type Paint = Hideable & {
  readonly as: PaintKind;
  /** At least one. A pattern and a plain color have the first. */
  readonly stops: readonly Stop[];
  /** In degrees, as in CSS: 0 goes up, 90 to the right. A pattern is turned by it. */
  readonly angle?: number | undefined;
  /** From one sign of a pattern to the next, in pixels. */
  readonly gap?: number | undefined;
  /** How large a sign of it is: a dot from edge to edge, or a line. */
  readonly size?: number | undefined;
  /** From 0 to 1. */
  readonly opacity?: number | undefined;
  /** Where the middle of a gradient is, as parts of the width and the height. Left out, the middle of the shape. */
  readonly across?: number | undefined;
  readonly down?: number | undefined;
  /** How far one from the middle goes. Left out it is 1, and the last color is at the edges of the shape. */
  readonly reach?: number | undefined;
  /** Of a `picture`, as a `data:` address. Without one, nothing is drawn. */
  readonly image?: string | undefined;
  /** How large that picture is by itself, in pixels. */
  readonly wide?: number | undefined;
  readonly high?: number | undefined;
  /** How it lies in the shape. Left out, it fills the shape, and what does not fit is cut off. */
  readonly fit?: (typeof PAINT_FITS)[number] | undefined;
  /** For `tile`: how many times as large as by itself each one is. */
  readonly scale?: number | undefined;
};
export const isBlend = ({ as }: Paint): boolean => BLENDS.some((one) => one === as);
/** Its colors that are seen: a picture keeps those of the kind that it was before. */
export const stopsSeen = ({ as, stops }: Paint): readonly Stop[] => (as === 'picture' ? [] : stops);
export const isPattern = ({ as }: Paint): boolean => PATTERNS.some((one) => one === as);
/** What is left out, as it is then. */
export const GAP = 12;
export const SIZE = 3;
export const angleOf = ({ as, angle }: Paint): number => angle ?? (as === 'linear' ? 180 : 0);

export const MOST_PAINTS = 8;
export const MOST_STOPS = 12;
const within = (value: number, least: number, most: number): number =>
  Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : least;
const part = (value: number | undefined): number | undefined =>
  value === undefined || value >= 1 ? undefined : within(value, 0, 1);
const known = (value: number | undefined, least: number, most: number): number | undefined =>
  value === undefined ? undefined : within(value, least, most);

/** The middle may be a little beside the shape. */
const placed = (value: number | undefined): number | undefined =>
  value === undefined || Math.abs(value - 0.5) < 0.005 ? undefined : known(value, -1, 2);

function soundPaint({ as, stops, off, angle, gap, size, opacity, ...round }: Paint): Paint {
  const all = stops.slice(0, MOST_STOPS).map(({ at, color, opacity: own }) => {
    const [place, seen] = [within(at, 0, 1), part(own)];
    return seen === undefined ? { at: place, color } : { at: place, color, opacity: seen };
  });
  const made = {
    angle: angle === undefined ? undefined : ((angle % 360) + 360) % 360,
    gap: known(gap, 1, 1000),
    size: known(size, 0.1, 1000),
    opacity: part(opacity),
    across: placed(round.across),
    down: placed(round.down),
    image: round.image,
    wide: known(round.wide, 1, 1e5),
    high: known(round.high, 1, 1e5),
    fit: round.fit,
    scale: round.scale === 1 ? undefined : known(round.scale, 0.01, 100),
    reach: round.reach === 1 ? undefined : known(round.reach, 0.05, 4),
  };
  return {
    as,
    stops: all,
    ...(off && { off }),
    ...Object.fromEntries(Object.entries(made).filter(([, one]) => one !== undefined)),
  };
}
/** Those that can be drawn, or nothing where there are none. */
export function soundPaints(paints: readonly Paint[] = []): readonly Paint[] | undefined {
  const all = paints
    .filter(({ stops }) => stops.length > 0)
    .slice(0, MOST_PAINTS)
    .map(soundPaint);
  return all.length === 0 ? undefined : all;
}
/** The stops in their order: they may be written in another one. */
export const inOrder = ({ stops }: Paint): Stop[] => stops.toSorted((a, b) => a.at - b.at);

/** Whether the shape has one plain form that can be painted. Drawn by hand, a fill is made of strokes instead. */
export const canPaint = (shape: Shape): boolean =>
  shape.way !== undefined ||
  !(
    isBare(shape.shape) ||
    isLane(shape) ||
    [TABLE, CELL, 'line', 'image', 'group'].includes(shape.shape)
  );
