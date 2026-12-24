/**
 * Keeps stacks in order: whatever an edit did, afterwards what lies in a stack stands one after the other, and each side
 * that goes by its content or fills its stack is as long as that asks for. Widths come first and heights after them, as
 * a text that is wrapped is as high as its width lets it be. Only what an edit has to do with is looked at: texts are not
 * equally wide on all devices, and an edit elsewhere is no reason to change them.
 */
import { boxFromCorner, sameBox, type Box } from '../canvas/geometry';
import { broken, heightOf, measureOn, type Measure } from '../draw/text';
import type { Page, Shape, Thing } from '../model';
import { formOf } from '../shapes/forms';
import { hasSideTitle, isLane, paramsOf, titleOf } from '../shapes/lanes';
import { around, familyOf, type Family } from '../shapes/place';
import { saidOf } from '../shapes/saying';
import { patched } from './edits';

type Side = 'width' | 'height';
type Size = Readonly<Record<Side, number>>;
type Room = { readonly start: number; readonly end: number };
/** Shorter than this, nothing could be seen or grabbed. */
const LEAST = 1;
const PART = { start: 0, center: 0.5, end: 1, between: 0 } as const;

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

/** One that is turned stands as it is: which of its sides would fill the stack is not clear. */
const fills = ({ sizing, rotation }: Shape, side: Side): boolean =>
  sizing?.[side] === 'fill' && rotation === 0;

/** What is between the edge of a stack and what lies in it. */
function roomOf(shape: Shape, side: Side): Room {
  const { top = 0, right = 0, bottom = 0, left = 0 } = shape.stack?.padding ?? {};
  const isBeside = hasSideTitle(shape) === (side === 'width');
  const title =
    isLane(shape) && isBeside ? titleOf(shape.box.width, shape.box.height, paramsOf(shape)) : 0;
  return side === 'width'
    ? { start: left + title, end: right }
    : { start: top + title, end: bottom };
}

function sizerOf(page: Page, family: Family, marked: Set<string>, measure: Measure) {
  const sizes = new Map<string, Size>();
  const measured = measureOn(page, measure);
  const sizeOf = (shape: Shape): Size => sizes.get(shape.id) ?? shape.box;
  /** How much of the stack a shape takes, which is more than its own side when it is turned. */
  const extent = (shape: Shape, side: Side, length = sizeOf(shape)[side]): number => {
    if (shape.rotation === 0) return length;
    const angle = (shape.rotation * Math.PI) / 180;
    const other = sizeOf(shape)[side === 'width' ? 'height' : 'width'];
    return Math.abs(Math.cos(angle)) * length + Math.abs(Math.sin(angle)) * other;
  };
  const textLength = (shape: Shape, side: Side): number | undefined => {
    const { textLook } = shape;
    const { inset, wraps, size } = textLook;
    const text = saidOf(family, page, shape)?.text ?? shape.text;
    if (text.length === 0 || !canFitText(shape)) return undefined;
    if (side === 'width') {
      const lines = broken(text, textLook, measured);
      return Math.ceil(Math.max(...lines.map(({ width }) => width))) + inset.left + inset.right;
    }
    const room = Math.max(size, sizeOf(shape).width - inset.left - inset.right);
    const lines = broken(text, textLook, measured, wraps ? room : undefined);
    return Math.ceil(heightOf(lines)) + inset.top + inset.bottom;
  };
  /** The length that a side has before a stack gives it another one. */
  const natural = (shape: Shape, side: Side): number => {
    const own = sizeOf(shape)[side];
    if (!marked.has(shape.id) || shape.collapsed || shape.sizing?.[side] !== 'content') return own;
    const { stack } = shape;
    if (stack === undefined) return textLength(shape, side) ?? own;
    const members = membersOf(family, shape);
    const asking = members.filter((member) => !fills(member, side));
    const isAlong = side === sideAlong(stack);
    // What fills the stack needs one that has a length of its own
    if (asking.length === 0 || (isAlong && asking.length < members.length)) return own;
    const lengths = asking.map((member) => extent(member, side, natural(member, side)));
    const inside = isAlong
      ? lengths.reduce((sum, length) => sum + length, stack.gap * (lengths.length - 1))
      : Math.max(...lengths);
    const { start, end } = roomOf(shape, side);
    return Math.max(LEAST, start + inside + end);
  };
  /** Gives a side its length, and with it those of what lies in the shape. */
  const spread = (shape: Shape, side: Side, length: number): void => {
    if (Math.abs(sizeOf(shape)[side] - length) > 1e-6) {
      marked.add(shape.id);
      sizes.set(shape.id, { ...sizeOf(shape), [side]: length });
    }
    const { stack } = shape;
    if (stack === undefined || shape.collapsed || !marked.has(shape.id)) return;
    const members = membersOf(family, shape);
    const { start, end } = roomOf(shape, side);
    const inside = length - start - end;
    const filling = members.filter((member) => fills(member, side));
    const taken = members
      .filter((member) => !filling.includes(member))
      .reduce((sum, member) => sum + extent(member, side, natural(member, side)), 0);
    const share =
      side === sideAlong(stack)
        ? (inside - taken - stack.gap * (members.length - 1)) / filling.length
        : inside;
    for (const member of members)
      spread(
        member,
        side,
        filling.includes(member) ? Math.max(LEAST, share) : natural(member, side),
      );
  };
  return { sizeOf, extent, natural, spread };
}

/** Where along one axis each member begins, counted from the edge of the stack. */
function startsOf(shape: Shape, side: Side, length: number, extents: readonly number[]): number[] {
  const { stack } = shape;
  if (stack === undefined) return [];
  const { start, end } = roomOf(shape, side);
  const inside = length - start - end;
  // What has too little room begins at the start and runs over the end
  const spare = (taken: number): number => Math.max(0, inside - taken);
  if (side !== sideAlong(stack))
    return extents.map((extent) => start + spare(extent) * PART[stack.align]);
  const between = stack.gap * (extents.length - 1);
  const free = spare(extents.reduce((sum, extent) => sum + extent, between));
  const isShared = stack.along === 'between' && extents.length > 1;
  const gap = stack.gap + (isShared ? free / (extents.length - 1) : 0);
  let at = start + free * PART[stack.along];
  return extents.map((extent) => {
    const here = at;
    at += extent + gap;
    return here;
  });
}

/** A side that was pulled by hand has from then on the length that it was given. */
function pulled(old: Thing | undefined, now: Thing): Thing {
  if (now.kind !== 'shape' || now.sizing === undefined || old?.kind !== 'shape') return now;
  if (old.sizing !== now.sizing || old.collapsed !== now.collapsed) return now;
  const [width, height] = (['width', 'height'] as const).map((side) =>
    Math.abs(old.box[side] - now.box[side]) > 1e-6 ? undefined : now.sizing?.[side],
  );
  if (width === now.sizing.width && height === now.sizing.height) return now;
  const isFree = width === undefined && height === undefined;
  return { ...now, sizing: isFree ? undefined : { width, height } };
}

const sameList = (a: readonly Thing[] = [], b: readonly Thing[] = []): boolean =>
  a.length === b.length && a.every((thing, i) => thing === b[i]);
/** The shapes that an edit has to do with, and all that they lie in. */
function touchedBy(was: Family, now: Family): Set<string> {
  const found = new Set<string>();
  for (const thing of now.byId.values()) {
    if (thing.kind !== 'shape' || (thing.stack === undefined && thing.sizing === undefined))
      continue;
    const isSame =
      was.byId.get(thing.id) === thing &&
      (thing.stack === undefined || sameList(was.within.get(thing.id), now.within.get(thing.id)));
    if (isSame) continue;
    for (const one of [thing, ...around(now, thing)]) if (one.kind === 'shape') found.add(one.id);
  }
  return found;
}

/** The thing from before when all that is left of an edit is that it was made. */
function unchanged(old: Thing | undefined, now: Thing): Thing {
  if (old === undefined || old === now || old.kind !== 'shape' || now.kind !== 'shape') return now;
  const known = new Map<string, unknown>(Object.entries(old));
  const isSame =
    sameBox(old.box, now.box) &&
    Object.entries(now).every(([name, value]) => name === 'box' || known.get(name) === value);
  return isSame ? old : now;
}

/** The page after an edit, with the stacks in order that the edit changed. */
export function stacked(before: Page, after: Page, measure: Measure): Page {
  const hasAny = after.things.some(
    (thing) => thing.kind === 'shape' && (thing.stack !== undefined || thing.sizing !== undefined),
  );
  if (before === after || !hasAny) return after;
  const was = familyOf(before.things);
  const page = patched(
    after,
    after.things.map(({ id }) => id),
    (thing) => pulled(was.byId.get(thing.id), thing),
  );
  const family = familyOf(page.things);
  const marked = touchedBy(was, family);
  if (marked.size === 0) return after;
  const shapes = (): Shape[] =>
    [...marked].flatMap((id) => {
      const thing = family.byId.get(id);
      return thing?.kind === 'shape' ? [thing] : [];
    });
  const { sizeOf, extent, natural, spread } = sizerOf(page, family, marked, measure);
  const outer = shapes().filter((shape) => stackAround(family, shape) === undefined);
  for (const side of ['width', 'height'] as const)
    for (const shape of outer) spread(shape, side, natural(shape, side));
  const boxes = new Map<string, Box>(
    outer.map((shape) => [shape.id, boxFromCorner(shape.box, shape.rotation, sizeOf(shape))]),
  );
  for (const shape of shapes()) {
    if (shape.stack === undefined || shape.collapsed) continue;
    const members = membersOf(family, shape);
    const [across, down] = (['width', 'height'] as const).map((side) => {
      const extents = members.map((member) => extent(member, side));
      const starts = startsOf(shape, side, sizeOf(shape)[side], extents);
      // A shape that is turned stands in the middle of what it takes
      return members.map(
        (member, i) => (starts[i] ?? 0) + ((extents[i] ?? 0) - sizeOf(member)[side]) / 2,
      );
    });
    for (const [i, member] of members.entries())
      boxes.set(member.id, { ...sizeOf(member), x: across?.[i] ?? 0, y: down?.[i] ?? 0 });
  }
  const things = page.things.map((thing): Thing => {
    const box = boxes.get(thing.id);
    if (box === undefined || thing.kind !== 'shape')
      return unchanged(was.byId.get(thing.id), thing);
    const { x, y, width, height } = box;
    return unchanged(was.byId.get(thing.id), { ...thing, box: { x, y, width, height } });
  });
  const known = new Map<string, unknown>(Object.entries(before));
  const isBack =
    sameList(things, before.things) &&
    Object.entries(after).every(([name, value]) => name === 'things' || known.get(name) === value);
  return isBack ? before : { ...page, things };
}
