/** How long the sides in stacks are, and which lines the shapes of one that wraps stand in. */
import { broken, heightOf, measureOn, type Measure } from '../draw/text';
import type { Page, Shape } from '../model';
import { hasSideTitle, isLane, paramsOf, titleOf } from '../shapes/lanes';
import type { Family } from '../shapes/place';
import { saidOf } from '../shapes/saying';
import { canFitText, isWrapped, LIMITS, membersOf, sideAlong, type Side } from './stackParts';

type Size = Readonly<Record<Side, number>>;
type Room = { readonly start: number; readonly end: number };
/** What stands beside each other, and how much of the stack that takes across the way. */
type Band = { readonly members: readonly Shape[]; readonly start: number; readonly length: number };
/** Shorter than this, nothing could be seen or grabbed. */
const LEAST = 1;
/** Which part of the room to spare is before what stands there. */
export const PART = { start: 0, center: 0.5, end: 1, between: 0 } as const;
/** Lengths that differ by less are the same. */
const NEARLY = 1e-6;
const sum = (lengths: readonly number[]): number => lengths.reduce((all, one) => all + one, 0);

/** One that is turned stands as it is: which of its sides would fill the stack is not clear. */
const fills = ({ sizing, rotation }: Shape, side: Side): boolean =>
  sizing?.[side] === 'fill' && rotation === 0;
const leastOf = ({ sizing }: Shape, side: Side): number =>
  Math.max(LEAST, sizing?.[LIMITS[side].least] ?? LEAST);
/** A length within what a side is allowed to have. The least one counts when the two do not go together. */
const within = (shape: Shape, side: Side, length: number): number =>
  shape.sizing?.[side] === undefined
    ? length
    : Math.max(leastOf(shape, side), Math.min(shape.sizing[LIMITS[side].most] ?? Infinity, length));

/** From one line of a stack that wraps to the next. */
const gapBetween = ({ stack }: Shape): number => stack?.lineGap ?? stack?.gap ?? 0;

/** Shares out the room among shapes that fill it. What one cannot take because of its limits goes to the others. */
function sharedOut(room: number, members: readonly Shape[], side: Side): Map<string, number> {
  const lengths = new Map<string, number>();
  let left = [...members];
  while (left.length > 0) {
    const share = (room - sum([...lengths.values()])) / left.length;
    const off = left.map((member) => within(member, side, share) - share);
    const all = sum(off);
    // Those that ask for more come before those that take less, unless the others leave more than that
    const settled = left.filter((_, i) => {
      const by = off[i] ?? 0;
      return Math.abs(all) < NEARLY || (all > 0 ? by > 0 : by < 0);
    });
    for (const member of settled) lengths.set(member.id, within(member, side, share));
    left = left.filter((member) => !settled.includes(member));
  }
  return lengths;
}

/** What is between the edge of a stack and what lies in it. */
export function roomOf(shape: Shape, side: Side): Room {
  const { top = 0, right = 0, bottom = 0, left = 0 } = shape.stack?.padding ?? {};
  const isBeside = hasSideTitle(shape) === (side === 'width');
  const title =
    isLane(shape) && isBeside ? titleOf(shape.box.width, shape.box.height, paramsOf(shape)) : 0;
  return side === 'width'
    ? { start: left + title, end: right }
    : { start: top + title, end: bottom };
}

export function sizerOf(page: Page, family: Family, marked: Set<string>, measure: Measure) {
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
  const lines = new Map<string, readonly Shape[][]>();
  /** What stands beside each other in a stack that wraps. Asked for only when its width is known. */
  const linesOf = (shape: Shape, members = membersOf(family, shape)): readonly Shape[][] => {
    const known = lines.get(shape.id);
    if (known !== undefined) return known;
    if (!isWrapped(shape) || members.length === 0) return [members];
    const { start, end } = roomOf(shape, 'width');
    const room = sizeOf(shape).width - start - end;
    const gap = shape.stack?.gap ?? 0;
    const made: Shape[][] = [];
    let taken = Infinity;
    for (const member of members) {
      const length = fills(member, 'width')
        ? leastOf(member, 'width')
        : extent(member, 'width', natural(member, 'width'));
      const last = made.at(-1);
      if (last === undefined || taken + gap + length > room + NEARLY) {
        made.push([member]);
        taken = length;
      } else {
        last.push(member);
        taken += gap + length;
      }
    }
    lines.set(shape.id, made);
    return made;
  };
  /** How long the stack is across the way for these shapes, by those that do not fill it. */
  const across = (members: readonly Shape[], side: Side): number =>
    Math.max(
      0,
      ...members.map((member) => {
        if (!fills(member, side)) return extent(member, side, natural(member, side));
        const least = leastOf(member, side);
        return least > LEAST ? least : 0;
      }),
    );
  /** The length that a side has before a stack gives it another one. */
  const natural = (shape: Shape, side: Side): number => {
    const own = sizeOf(shape)[side];
    if (!marked.has(shape.id) || shape.collapsed || shape.sizing?.[side] !== 'content') return own;
    const { stack } = shape;
    if (stack === undefined) return within(shape, side, textLength(shape, side) ?? own);
    const members = membersOf(family, shape);
    const asking = members.filter((member) => !fills(member, side));
    const isAlong = side === sideAlong(stack);
    // What fills the stack needs one that has a length of its own
    if (asking.length === 0 || (isAlong && asking.length < members.length))
      return within(shape, side, own);
    const { start, end } = roomOf(shape, side);
    const inside = isAlong
      ? sum(asking.map((member) => extent(member, side, natural(member, side)))) +
        stack.gap * (asking.length - 1)
      : sum(linesOf(shape, members).map((line) => across(line, side))) +
        gapBetween(shape) * (linesOf(shape, members).length - 1);
    return within(shape, side, Math.max(LEAST, start + inside + end));
  };
  /** The lines of a stack with their places across the way. One alone has all the room. */
  const bandsOf = (shape: Shape): Band[] => {
    const { stack } = shape;
    if (stack === undefined) return [];
    const side = stack.way === 'row' ? 'height' : 'width';
    const { start, end } = roomOf(shape, side);
    const room = sizeOf(shape)[side] - start - end;
    const all = linesOf(shape);
    const [first] = all;
    if (all.length < 2) return [{ members: first ?? [], start, length: room }];
    const lengths = all.map((line) => across(line, side));
    const gap = gapBetween(shape);
    const free = Math.max(0, room - sum(lengths) - gap * (all.length - 1));
    // Lines in which all fill the stack take the room that the others leave
    const empty = lengths.filter((length) => length === 0).length;
    let at = start + (empty === 0 ? free * PART[stack.align] : 0);
    return all.map((members, i) => {
      const own = lengths[i] ?? 0;
      const length = own === 0 ? Math.max(LEAST, free / empty) : own;
      const band = { members, start: at, length };
      at += length + gap;
      return band;
    });
  };
  /** Gives a side its length, and with it those of what lies in the shape. */
  const spread = (shape: Shape, side: Side, length: number): void => {
    if (Math.abs(sizeOf(shape)[side] - length) > NEARLY) {
      marked.add(shape.id);
      sizes.set(shape.id, { ...sizeOf(shape), [side]: length });
    }
    const { stack } = shape;
    if (stack === undefined || shape.collapsed || !marked.has(shape.id)) return;
    const isAlong = side === sideAlong(stack);
    const { start, end } = roomOf(shape, side);
    const bands = isAlong
      ? linesOf(shape).map((members) => ({ members, length: length - start - end }))
      : bandsOf(shape);
    for (const { members, length: room } of bands) {
      const filling = members.filter((member) => fills(member, side));
      const taken = members
        .filter((member) => !filling.includes(member))
        .map((member) => extent(member, side, natural(member, side)));
      const shares = isAlong
        ? sharedOut(room - sum(taken) - stack.gap * (members.length - 1), filling, side)
        : new Map(filling.map((member) => [member.id, within(member, side, room)]));
      for (const member of members)
        spread(member, side, Math.max(LEAST, shares.get(member.id) ?? natural(member, side)));
    }
  };
  return { sizeOf, extent, natural, spread, bandsOf };
}
