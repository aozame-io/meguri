/** Things as a text wants them to look. */
import { richOf, type Line, type Shape, type TextLook } from '../model';
import type { SketchLook } from './sketch';

/** A thing with the look that a text gives it. */
export const looked = <T extends Shape | Line>(thing: T, look: SketchLook = {}): T => ({
  ...thing,
  look: {
    ...thing.look,
    ...(look.fill === undefined ? {} : { fill: look.fill === 'none' ? undefined : look.fill }),
    ...(look.stroke === undefined
      ? {}
      : { stroke: look.stroke === 'none' ? undefined : look.stroke }),
    ...(look.strokeWidth === undefined ? {} : { strokeWidth: look.strokeWidth }),
    ...(look.dash === undefined ? {} : { dash: look.dash }),
  },
  textLook: { ...thing.textLook, ...(look.color === undefined ? {} : { color: look.color }) },
});
/** A shape that says something. */
export const written = (shape: Shape, text: string, change: Partial<TextLook> = {}): Shape => ({
  ...shape,
  text: richOf(text),
  textLook: { ...shape.textLook, ...change },
});
