/** The line around a shape, where it is not the usual one: in the middle of the edge, round, and as wide on all sides. */
export type Wide = {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
};
export const PLACES = ['inside', 'outside'] as const;
export const CAPS = ['round', 'square'] as const;
export const JOINS = ['miter', 'bevel'] as const;
export type Border = {
  /** On which side of the edge it lies. */
  readonly place?: (typeof PLACES)[number] | undefined;
  /** How its ends look, and those of its dashes. Left out, they are cut off. */
  readonly cap?: (typeof CAPS)[number] | undefined;
  /** How it looks at the corners. Left out, they are round. */
  readonly join?: (typeof JOINS)[number] | undefined;
  /** How wide it is on each side of a rectangle, in place of one width for all. */
  readonly sides?: Wide | undefined;
};
const MOST = 1000;
const wide = (value: number): number => Math.min(MOST, Math.max(0, value));

/** Nothing where all of it is as usual. */
export function soundBorder({ place, cap, join, sides }: Border = {}): Border | undefined {
  const said = {
    ...(place === undefined ? {} : { place }),
    ...(cap === undefined ? {} : { cap }),
    ...(join === undefined ? {} : { join }),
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
  readonly stroke: string | undefined;
  readonly strokeWidth: number;
}): number => {
  if (stroke === undefined || border?.place === 'inside') return 0;
  const { top, right, bottom, left } = border?.sides ?? {
    top: strokeWidth,
    right: strokeWidth,
    bottom: strokeWidth,
    left: strokeWidth,
  };
  const most = Math.max(top, right, bottom, left);
  return border?.place === 'outside' ? most : border?.sides === undefined ? 0 : most / 2;
};
