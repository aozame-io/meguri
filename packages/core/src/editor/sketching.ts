/** How the hand draws: with what, how wide, and whether only the pen does. For the one who draws, and not for the drawing. */
import { boolean, type InferOutput, minValue, object, optional, pipe, safeParse } from 'valibot';

import { Color, sure } from '../brands';
import type { Pressed } from '../canvas/gestures';
import { numberUpTo } from '../outside';

export const [WIDEST, HARDEST] = [100, 10];
const PAINT = sure(Color, '#ffd966');
const SketchingKept = object({
  /** Fingers move the sheet then, and draw nothing. */
  onlyPen: optional(boolean(), false),
  brush: optional(boolean(), false),
  /** How wide the brush is. */
  width: optional(pipe(numberUpTo(WIDEST), minValue(1)), 8),
  /** How much the pressure of the pen changes that. With 0 it does not. */
  pressure: optional(pipe(numberUpTo(HARDEST), minValue(0)), 5),
  /** How wide the eraser is. */
  eraser: optional(pipe(numberUpTo(WIDEST), minValue(1)), 20),
  /** What the bucket fills with. */
  paint: optional(Color, PAINT),
});
export type Sketching = Readonly<InferOutput<typeof SketchingKept>>;
export const SKETCHING: Sketching = {
  onlyPen: false,
  brush: false,
  width: 8,
  pressure: 5,
  eraser: 20,
  paint: PAINT,
};

/** What the browser has kept of it. What cannot be read is as at first. */
export function sketchingFrom(text: string | null): Sketching {
  try {
    const read = safeParse(SketchingKept, JSON.parse(text ?? '{}'));
    return read.success ? read.output : SKETCHING;
  } catch {
    return SKETCHING;
  }
}

/** Half of the width of the brush where the pen is pressed so. A mouse and a finger always press the same. */
export function halfOf({ width, pressure }: Sketching, { pressure: now = 0.5 }: Pressed): number {
  return Math.max(0.25, (width / 2) * (1 + (pressure / HARDEST) * (2 * now - 1) * 0.9));
}
