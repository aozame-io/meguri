/** Lengths that a shape has from a style: how far apart things lie in it, and how round its corners are. */
import type { Shape, Thing } from '../model';
import { cornerRadius } from '../shapes/corners';
import { canRound } from '../shapes/forms';
import { LENGTH_PARTS, type LengthPart, type StyledPart } from '../style';

export const isLength = (part: StyledPart): part is LengthPart =>
  LENGTH_PARTS.some((one) => one === part);

/** Which of the lengths there are at a shape. */
export const lengthsAt = (thing: Thing): readonly LengthPart[] =>
  thing.kind === 'shape'
    ? LENGTH_PARTS.filter((part) =>
        part === 'radius' ? canRound(thing.shape) : thing.stack !== undefined,
      )
    : [];

/** The length that a shape says itself. Two sides that differ have none together, and neither has a corner in percent. */
export function lengthOf(thing: Thing, part: LengthPart): number | undefined {
  if (thing.kind !== 'shape') return undefined;
  if (part === 'radius') {
    const { absoluteArcSize, arcSize } = thing.params;
    const isSaid = thing.look.rounded && canRound(thing.shape) && absoluteArcSize === 1;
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

/** The shape with that length, where it has room for one. */
export function lengthened(shape: Shape, part: LengthPart, length: number): Shape {
  if (part === 'radius')
    return canRound(shape.shape)
      ? {
          ...shape,
          look: { ...shape.look, rounded: true },
          params: { ...shape.params, absoluteArcSize: 1, arcSize: length * 2 },
        }
      : shape;
  const { stack } = shape;
  if (stack === undefined) return shape;
  if (part === 'gap') return { ...shape, stack: { ...stack, gap: length } };
  const sides =
    part === 'across' ? { left: length, right: length } : { top: length, bottom: length };
  return { ...shape, stack: { ...stack, padding: { ...stack.padding, ...sides } } };
}
