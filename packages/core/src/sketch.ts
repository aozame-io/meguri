/** How things look that are drawn by hand. */

/** How the inside of a thing drawn by hand is filled. */
export const SKETCH_FILLS = [
  'hachure',
  'cross-hatch',
  'zigzag',
  'zigzag-line',
  'dashed',
  'dots',
  'solid',
] as const;
export type SketchFill = (typeof SKETCH_FILLS)[number];
export type Sketch = {
  readonly fill: SketchFill;
  /** From one line of the filling to the next. Left out, it goes by the width of the outline, as `weight` does. */
  readonly gap?: number | undefined;
  /** In degrees, clockwise. Left out, the lines rise to the right. */
  readonly angle?: number | undefined;
  /** How wide the lines of the filling are. */
  readonly weight?: number | undefined;
  /** How much the hand shakes: 1 is as usual. */
  readonly jiggle?: number | undefined;
};
