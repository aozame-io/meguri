/** The line around a shape, where it is not the usual one: in the middle of the edge, round, and as wide on all sides. */
import type { Color } from './brands';
import { soundPaints, type Paint } from './paint';

export type Wide = {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
};
export const PLACES = ['inside', 'outside'] as const;
export const CAPS = ['round', 'square'] as const;
export const JOINS = ['miter', 'bevel'] as const;
/** What a line can be drawn with in place of a pen. */
export const BRUSHES = ['ink', 'pencil', 'dry', 'chalk', 'spray', 'beads'] as const;
export type Brush = (typeof BRUSHES)[number];
/** What makes a line look drawn by a hand. */
export type HandLine = {
  /** How wide it is along its way: at which part of it, and in parts of its width. */
  readonly widths?: readonly (readonly [at: number, wide: number])[] | undefined;
  readonly brush?: Brush | undefined;
  /** It goes so far beside its way, and to the other side after about so much. In pixels. */
  readonly waver?: { readonly far: number; readonly often: number } | undefined;
};
export type Border = HandLine & {
  /** On which side of the edge it lies. */
  readonly place?: (typeof PLACES)[number] | undefined;
  /** How its ends look, and those of its dashes. Left out, they are cut off. */
  readonly cap?: (typeof CAPS)[number] | undefined;
  /** How it looks at the corners. Left out, they are round. */
  readonly join?: (typeof JOINS)[number] | undefined;
  /** How wide it is on each side of a rectangle, in place of one width for all. */
  readonly sides?: Wide | undefined;
  /** Over its color, from the bottom up. */
  readonly paints?: readonly Paint[] | undefined;
  /** With `miter`: corners that are sharper than so many degrees are cut off. Left out, it is about 29, as in SVG. */
  readonly tip?: number | undefined;
};
export const TIP = 28.96;
/** How far a corner may reach, in widths of the line, as SVG says it. */
export const longestTip = ({ join, tip }: Border = {}): number | undefined =>
  join === 'miter' && tip !== undefined ? 1 / Math.sin((tip * Math.PI) / 360) : undefined;
const MOST = 1000;
const wide = (value: number): number => Math.min(MOST, Math.max(0, value));

/** More than twice as wide is a wider line. */
export const [WIDEST_PART, MOST_WIDTHS, FARTHEST] = [2, 20, 100];
const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
function soundHand({ widths = [], brush, waver }: HandLine): HandLine {
  const stops = widths
    .slice(0, MOST_WIDTHS)
    .map(([at, part]) => [within(at, 0, 1), within(part, 0, WIDEST_PART)] as const)
    .toSorted(([a], [b]) => a - b);
  return {
    ...(stops.every(([, part]) => part === 1) ? {} : { widths: stops }),
    ...(brush === undefined ? {} : { brush }),
    ...(waver === undefined || waver.far <= 0
      ? {}
      : { waver: { far: within(waver.far, 0, FARTHEST), often: within(waver.often, 2, MOST) } }),
  };
}
/** Whether the line is a filled form of its own, and not what a pen draws. */
export const isByHand = (border: Border | undefined): boolean =>
  border?.widths !== undefined || border?.brush !== undefined || border?.waver !== undefined;

/** Nothing where all of it is as usual. */
export function soundBorder({ place, cap, join, sides, paints, tip = TIP, ...hand }: Border = {}):
  | Border
  | undefined {
  const over = soundPaints(paints);
  const said = {
    ...soundHand(hand),
    ...(place === undefined ? {} : { place }),
    ...(cap === undefined ? {} : { cap }),
    ...(join === undefined ? {} : { join }),
    ...(over && { paints: over }),
    ...(join === 'miter' && Math.abs(tip - TIP) > 0.01
      ? { tip: Math.min(180, Math.max(1, tip)) }
      : {}),
    ...(sides === undefined
      ? {}
      : {
          sides: {
            top: wide(sides.top),
            right: wide(sides.right),
            bottom: wide(sides.bottom),
            left: wide(sides.left),
          },
        }),
  };
  return Object.keys(said).length === 0 ? undefined : said;
}
/** How far a line lies beyond the edge, besides the half of it that every one does. */
export const borderReach = ({
  border,
  stroke,
  strokeWidth,
}: {
  readonly border?: Border | undefined;
  readonly stroke: Color | undefined;
  readonly strokeWidth: number;
}): number => {
  if (stroke === undefined || border?.place === 'inside') return 0;
  if (isByHand(border)) {
    const widest = Math.max(1, ...(border?.widths ?? []).map(([, part]) => part));
    const half = (strokeWidth * widest * (border?.brush === 'spray' ? 3 : 1)) / 2;
    const beyond = border?.place === 'outside' ? half * 2 : half - strokeWidth / 2;
    return Math.max(0, beyond) + (border?.waver?.far ?? 0);
  }
  const { top, right, bottom, left } = border?.sides ?? {
    top: strokeWidth,
    right: strokeWidth,
    bottom: strokeWidth,
    left: strokeWidth,
  };
  const most = Math.max(top, right, bottom, left);
  return border?.place === 'outside' ? most : border?.sides === undefined ? 0 : most / 2;
};
