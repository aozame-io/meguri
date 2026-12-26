/** Paints of a shape over its fill: colors that turn into others, and patterns. The first lies at the bottom. */
import type { Shape } from './model';
import { isBare } from './shapes/forms';
import { isLane } from './shapes/lanes';
import { CELL, TABLE } from './shapes/tables';

const BLENDS = ['linear', 'radial', 'conic', 'diamond'] as const;
const PATTERNS = ['dots', 'lines', 'grid', 'checks', 'grain'] as const;
export const PAINT_KINDS = [...BLENDS, ...PATTERNS, 'color'] as const;
export type PaintKind = (typeof PAINT_KINDS)[number];
/** A color, and where it is on the way from 0 to 1. */
export type Stop = {
  readonly at: number;
  readonly color: string;
  /** From 0 to 1. Left out, nothing is seen through it. */
  readonly opacity?: number | undefined;
};
export type Paint = {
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
};
export const isBlend = ({ as }: Paint): boolean => BLENDS.some((one) => one === as);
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

function soundPaint({ as, stops, angle, gap, size, opacity }: Paint): Paint {
  const all = stops.slice(0, MOST_STOPS).map(({ at, color, opacity: own }) => {
    const [place, seen] = [within(at, 0, 1), part(own)];
    return seen === undefined ? { at: place, color } : { at: place, color, opacity: seen };
  });
  const made = {
    angle: angle === undefined ? undefined : ((angle % 360) + 360) % 360,
    gap: known(gap, 1, 1000),
    size: known(size, 0.1, 1000),
    opacity: part(opacity),
  };
  return {
    as,
    stops: all,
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
