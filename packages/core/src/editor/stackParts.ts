/** What there is to ask about a stack and the shapes in it, before anything is measured. */
import type { Shape, Thing } from '../model';
import { formOf } from '../shapes/forms';
import type { Family } from '../shapes/place';
import type { Sizing } from '../stack';

export type Side = 'width' | 'height';
/** The names of the limits of a side. */
export const LIMITS = {
  width: { least: 'leastWidth', most: 'mostWidth' },
  height: { least: 'leastHeight', most: 'mostHeight' },
} as const;

export const sideAlong = ({ way }: NonNullable<Shape['stack']>): Side =>
  way === 'row' ? 'width' : 'height';
const isMember = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && !thing.hidden && thing.placed === undefined;
/** What stands one after the other in a stack, in its order. */
export const membersOf = (family: Family, stack: Shape): Shape[] =>
  (family.within.get(stack.id) ?? []).filter(isMember);
/** The open stack that finds the place of a shape. */
export function stackAround(family: Family, shape: Shape): Shape | undefined {
  const outer = family.byId.get(shape.parent ?? '');
  return outer?.kind === 'shape' && outer.stack !== undefined && !outer.collapsed && isMember(shape)
    ? outer
    : undefined;
}

/** Whether a shape can be as large as its text: in other forms the text has only a part of the shape. */
export const canFitText = ({ shape, textLook, container }: Shape): boolean =>
  formOf(shape).inside === undefined &&
  !container &&
  shape !== 'group' &&
  shape !== 'image' &&
  shape !== 'line' &&
  !textLook.sideways &&
  textLook.beside.x === 0 &&
  textLook.beside.y === 0;

/** Whether what has no room beside the others goes into a line of its own. */
export const isWrapped = ({ stack }: Shape): boolean =>
  stack?.way === 'row' && stack.wraps === true;

/** What the sides go by after one of them goes by something else. A side with a length of its own has no limits. */
export function withSide(
  sizing: Sizing | undefined,
  side: Side,
  to: Sizing[Side],
): Sizing | undefined {
  const { least, most } = LIMITS[side];
  const next: Sizing = {
    ...sizing,
    [side]: to,
    ...(to === undefined ? { [least]: undefined, [most]: undefined } : {}),
  };
  return next.width === undefined && next.height === undefined ? undefined : next;
}
