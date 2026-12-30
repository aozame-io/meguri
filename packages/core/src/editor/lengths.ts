/** Lengths that a shape has from a style: how far apart things lie in it, and how round its corners are. */
import { tidy } from '../canvas/marks';
import type { Line, Shape, Thing } from '../model';
import { cornerRadius } from '../shapes/corners';
import { canRound } from '../shapes/forms';
import { CELL, ROW } from '../shapes/tables';
import { LENGTH_PARTS, type LengthPart, type StyledPart } from '../style';

export const isLength = (part: StyledPart): part is LengthPart =>
  LENGTH_PARTS.some((one) => one === part);

/** What is as large as what lies in it, or as its place in a table. */
const FOUND: ReadonlySet<string> = new Set(['group', CELL, ROW]);
function has(thing: Shape | Line, part: LengthPart): boolean {
  if (part === 'strokeWidth' || part === 'opacity') return true;
  if (thing.kind === 'line') return false;
  if (part === 'radius') return canRound(thing.shape);
  if (part === 'width' || part === 'height')
    return thing.sizing?.[part] === undefined && !FOUND.has(thing.shape);
  return thing.stack !== undefined;
}
/** Which of the lengths there are at a thing. */
export const lengthsAt = (thing: Thing): readonly LengthPart[] =>
  thing.kind === 'layer' ? [] : LENGTH_PARTS.filter((part) => has(thing, part));

/** The length that a thing says itself. Two sides that differ have none together, and neither has a corner in percent. */
export function lengthOf(thing: Thing, part: LengthPart): number | undefined {
  if (thing.kind === 'layer' || !has(thing, part)) return undefined;
  if (part === 'strokeWidth') return thing.look.strokeWidth;
  if (part === 'opacity') return tidy(thing.look.opacity * 100);
  if (thing.kind === 'line') return undefined;
  if (part === 'width' || part === 'height') return thing.box[part];
  if (part === 'radius') {
    const { absoluteArcSize, arcSize } = thing.params;
    const isSaid = thing.look.rounded && absoluteArcSize === 1;
    return isSaid && arcSize !== undefined ? arcSize / 2 : undefined;
  }
  const { stack } = thing;
  if (stack === undefined) return undefined;
  if (part === 'gap') return stack.gap;
  const { top, right, bottom, left } = stack.padding;
  const [one, other] = part === 'across' ? [left, right] : [top, bottom];
  return one === other ? one : undefined;
}
/** The same as it is seen, for a style that is made of it. */
export const lengthSeen = (thing: Thing, part: LengthPart): number | undefined =>
  part === 'radius' && thing.kind === 'shape' && thing.look.rounded && canRound(thing.shape)
    ? (lengthOf(thing, part) ?? Math.round(cornerRadius(thing)))
    : lengthOf(thing, part);

/** The thing with that length, where it has room for one. */
export function lengthened(thing: Shape | Line, part: LengthPart, length: number): Shape | Line {
  if (part === 'strokeWidth') return { ...thing, look: { ...thing.look, strokeWidth: length } };
  if (part === 'opacity')
    return { ...thing, look: { ...thing.look, opacity: Math.min(1, length / 100) } };
  return thing.kind === 'line' || !has(thing, part) ? thing : longer(thing, part, length);
}
function longer(shape: Shape, part: LengthPart, length: number): Shape {
  if (part === 'width' || part === 'height')
    return { ...shape, box: { ...shape.box, [part]: Math.max(1, length) } };
  if (part === 'radius')
    return {
      ...shape,
      look: { ...shape.look, rounded: true },
      params: { ...shape.params, absoluteArcSize: 1, arcSize: length * 2 },
    };
  const { stack } = shape;
  if (stack === undefined) return shape;
  if (part === 'gap') return { ...shape, stack: { ...stack, gap: length } };
  const sides =
    part === 'across' ? { left: length, right: length } : { top: length, bottom: length };
  return { ...shape, stack: { ...stack, padding: { ...stack.padding, ...sides } } };
}
