/** How long the sides in stacks are, and which lines the shapes of one that wraps stand in. */
import type { Measure } from '../draw/text';
import { firstBase } from '../draw/textMarks';
import type { Page, Shape } from '../model';
import type { Side } from '../shapes/fitting';
import { hasSideTitle, isLane, paramsOf, titleOf } from '../shapes/lanes';
import type { Family } from '../shapes/place';
import type { Stack } from '../stack';
import { columnsIn, isWrapped, LIMITS, membersOf, sideAlong, spanOf } from './stackParts';
import { textLength } from './textSizes';

type Size = Readonly<Record<Side, number>>;
type Room = { readonly start: number; readonly end: number };
/** What stands beside each other, and how much of the stack that takes across the way. */
type Band = { readonly members: readonly Shape[]; readonly start: number; readonly length: number };
/** Shorter than this, nothing could be seen or grabbed. */
const LEAST = 1;
/** Which part of the room to spare is before what stands there. */
export const PART = { start: 0, center: 0.5, end: 1, between: 0, baseline: 0 } as const;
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

/** What stands in each line of a stack with columns: one goes on below when it is too broad for what is left. */
function inColumns(members: readonly Shape[], columns: number): Shape[][] {
  const made: Shape[][] = [];
  let taken = columns;
  members.forEach((member) => {
    const span = spanOf(member, columns);
    if (taken + span > columns) {
      made.push([]);
      taken = 0;
    }
    made.at(-1)?.push(member);
    taken += span;
  });
  return made;
}
/** How long some columns beside each other are, with the gaps between them. */
const spanning = (column: number, gap: number, span: number): number =>
  column * span + gap * (span - 1);

/** From one line of a stack that wraps to the next. */
const gapBetween = ({ stack }: Shape): number => stack?.lineGap ?? stack?.gap ?? 0;

/** Shares out the room among shapes that fill it. What one cannot take because of its limits goes to the others. */
function sharedOut(room: number, members: readonly Shape[], side: Side): Map<string, number> {
  const lengths = new Map<string, number>();
  let left = [...members];
  // oxlint-disable-next-line no-restricted-syntax -- shares out the room again until every member has its length
  while (left.length > 0) {
    const share = (room - sum([...lengths.values()])) / left.length;
    const off = left.map((member) => within(member, side, share) - share);
    const all = sum(off);
    // Those that ask for more come before those that take less, unless the others leave more than that
    const settled = left.filter((_, i) => {
      const by = off[i] ?? 0;
      return Math.abs(all) < NEARLY || (all > 0 ? by > 0 : by < 0);
    });
    settled.forEach((member) => {
      lengths.set(member.id, within(member, side, share));
    });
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
  const sizeOf = (shape: Shape): Size => sizes.get(shape.id) ?? shape.box;
  /** How much of the stack a shape takes, which is more than its own side when it is turned. */
  const extent = (shape: Shape, side: Side, length = sizeOf(shape)[side]): number => {
    if (shape.rotation === 0) return length;
    const angle = (shape.rotation * Math.PI) / 180;
    const other = sizeOf(shape)[side === 'width' ? 'height' : 'width'];
    return Math.abs(Math.cos(angle)) * length + Math.abs(Math.sin(angle)) * other;
  };
  const lines = new Map<string, readonly Shape[][]>();
  /** What stands beside each other in a stack that wraps. Asked for only when its width is known. */
  const linesOf = (shape: Shape, members = membersOf(family, shape)): readonly Shape[][] => {
    const known = lines.get(shape.id);
    if (known !== undefined) return known;
    if (!isWrapped(shape) || members.length === 0) return [members];
    const columns = columnsIn(shape);
    if (columns !== undefined) {
      const all = inColumns(members, columns);
      lines.set(shape.id, all);
      return all;
    }
    const { start, end } = roomOf(shape, 'width');
    const room = sizeOf(shape).width - start - end;
    const gap = shape.stack?.gap ?? 0;
    const made: Shape[][] = [];
    let taken = Infinity;
    members.forEach((member) => {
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
    });
    lines.set(shape.id, made);
    return made;
  };
  /** How far below its upper edge the first line of its text stands. One without a text stands on its lower edge. */
  const baseOf = (member: Shape, height: number): number => {
    if (member.text.length === 0 || member.rotation !== 0) return extent(member, 'height', height);
    const { width } = sizeOf(member);
    return firstBase(member.text, member.textLook, { x: 0, y: 0, width, height }, measure);
  };
  /** The shapes of a line, each with its length across the way and how far its text is down. */
  const basesOf = (members: readonly Shape[], lengthOf: (member: Shape) => number): number[][] =>
    members.map((member) => [
      baseOf(member, lengthOf(member)),
      extent(member, 'height', lengthOf(member)),
    ]);
  /** How long the stack is across the way for these shapes, by those that do not fill it. */
  const across = (members: readonly Shape[], side: Side, align: Stack['align']): number => {
    const asking = members.filter((member) => !fills(member, side));
    const least = members.flatMap((member) => {
      const length = leastOf(member, side);
      return !fills(member, side) || length <= LEAST ? [] : [length];
    });
    const own = asking.map((member) => extent(member, side, natural(member, side)));
    if (align !== 'baseline' || side === 'width') return Math.max(0, ...least, ...own);
    const bases = basesOf(asking, (member) => natural(member, side));
    const above = Math.max(0, ...bases.map(([base = 0]) => base));
    const below = Math.max(0, ...bases.map(([base = 0, length = 0]) => length - base));
    return Math.max(above + below, ...least);
  };
  /** The length that a side has before a stack gives it another one. */
  const natural = (shape: Shape, side: Side): number => {
    const own = sizeOf(shape)[side];
    if (!marked.has(shape.id) || shape.collapsed || shape.sizing?.[side] !== 'content') return own;
    const { stack } = shape;
    if (stack === undefined) {
      const box = { ...shape.box, ...sizeOf(shape) };
      const length = textLength(family, page, { ...shape, box }, side, measure);
      return within(shape, side, length ?? own);
    }
    const members = membersOf(family, shape);
    const asking = members.filter((member) => !fills(member, side));
    const isAlong = side === sideAlong(stack);
    // What fills the stack needs one that has a length of its own
    const columns = isAlong ? columnsIn(shape) : undefined;
    const isShort = isAlong && columns === undefined && asking.length < members.length;
    if (asking.length === 0 || isShort) return within(shape, side, own);
    const { start, end } = roomOf(shape, side);
    if (columns !== undefined) {
      const wide = asking.map((member) => {
        const span = spanOf(member, columns);
        const length = extent(member, side, natural(member, side));
        return (length - stack.gap * (span - 1)) / span;
      });
      const inside = spanning(Math.max(LEAST, ...wide), stack.gap, columns);
      return within(shape, side, start + inside + end);
    }
    const inside = isAlong
      ? sum(asking.map((member) => extent(member, side, natural(member, side)))) +
        stack.gap * (asking.length - 1)
      : sum(linesOf(shape, members).map((line) => across(line, side, stack.align))) +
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
    const lengths = all.map((line) => across(line, side, stack.align));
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
  /** How wide one column is, by the width that the stack has. */
  const columnLength = (shape: Shape, columns: number): number => {
    const { start, end } = roomOf(shape, 'width');
    const gaps = (shape.stack?.gap ?? 0) * (columns - 1);
    return Math.max(LEAST, (sizeOf(shape).width - start - end - gaps) / columns);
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
    const columns = isAlong ? columnsIn(shape) : undefined;
    if (columns !== undefined) {
      const column = columnLength(shape, columns);
      membersOf(family, shape).forEach((member) => {
        const room = spanning(column, stack.gap, spanOf(member, columns));
        const own = fills(member, side) ? within(member, side, room) : natural(member, side);
        spread(member, side, Math.max(LEAST, own));
      });
      return;
    }
    bands.forEach(({ members, length: room }) => {
      const filling = members.filter((member) => fills(member, side));
      const taken = members
        .filter((member) => !filling.includes(member))
        .map((member) => extent(member, side, natural(member, side)));
      const shares = isAlong
        ? sharedOut(room - sum(taken) - stack.gap * (members.length - 1), filling, side)
        : new Map(filling.map((member) => [member.id, within(member, side, room)]));
      members.forEach((member) => {
        spread(member, side, Math.max(LEAST, shares.get(member.id) ?? natural(member, side)));
      });
    });
  };
  /** Where the members of a line begin along the way in a stack with columns, and how long the place of each is. */
  const cellsOf = (shape: Shape, members: readonly Shape[], columns: number): Room[] => {
    const gap = shape.stack?.gap ?? 0;
    const column = columnLength(shape, columns);
    let { start } = roomOf(shape, 'width');
    return members.map((member) => {
      const end = start + spanning(column, gap, spanOf(member, columns));
      const cell = { start, end };
      start = end + gap;
      return cell;
    });
  };
  /** How far down each shape of a line stands, so that their texts are on one line. */
  const dropsOf = (members: readonly Shape[]): number[] => {
    const bases = basesOf(members, (member) => sizeOf(member).height).map(([base = 0]) => base);
    const lowest = Math.max(0, ...bases);
    return bases.map((base) => lowest - base);
  };
  return { sizeOf, extent, natural, spread, bandsOf, cellsOf, dropsOf };
}
