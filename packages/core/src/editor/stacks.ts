/** What is done with stacks: made out of what stands on the page, given another order, and their sides another length. */
import { NO_THING, type ThingId } from '../brands';
import { boxAround, grow, middle, minus, turned, type Box, type Point } from '../canvas/geometry';
import { soundSpan } from '../columns';
import type { Scene } from '../draw/scene';
import type { Page, Shape } from '../model';
import { canFitText, type Side } from '../shapes/fitting';
import { familyOf, type Family, type Placed } from '../shapes/place';
import { CELL, ROW, TABLE } from '../shapes/tables';
import type { Sizing, Stack } from '../stack';
import { canHold, rehomed } from './containers';
import { topmost } from './copies';
import type { Editor } from './editor';
import { inserted, patched } from './edits';
import { FRAME, freshShape, STACK } from './newShapes';
import {
  columnsIn,
  isWrapped,
  LIMITS,
  membersOf,
  sideAlong,
  spanOf,
  stackAround,
  withSide,
} from './stackParts';
import { fittedToText } from './textSizes';

type Way = Stack['way'];
type Row = readonly (readonly [id: ThingId, box: Box])[];
const AXES = { row: ['x', 'width'], column: ['y', 'height'] } as const;

const along = (row: Row, way: Way): Row => {
  const [start, size] = AXES[way];
  return row.toSorted(([, a], [, b]) => a[start] + a[size] / 2 - b[start] - b[size] / 2);
};
/** From each to the next; below 0 where they overlap. */
const gapsOf = (row: Row, way: Way): number[] => {
  const [start, size] = AXES[way];
  return along(row, way).flatMap(([, box], i, all) => {
    const before = all[i - 1]?.[1];
    return before === undefined ? [] : [box[start] - before[start] - before[size]];
  });
};
/** Beside each other when nothing overlaps that way, and else below each other. */
const wayOf = (row: Row): Way =>
  row.length > 1 && Math.min(...gapsOf(row, 'row')) >= Math.min(0, ...gapsOf(row, 'column'))
    ? 'row'
    : 'column';
/** The edge or the middle that all have in common across the way. */
function alignOf(row: Row, way: Way): Stack['align'] {
  const [start, size] = AXES[way === 'row' ? 'column' : 'row'];
  const isAt = (part: number): boolean => {
    const places = row.map(([, box]) => box[start] + box[size] * part);
    return Math.max(...places) - Math.min(...places) < 1;
  };
  return isAt(0) ? 'start' : isAt(0.5) ? 'center' : isAt(1) ? 'end' : 'start';
}
/** The stack that changes the least about how things stand, with the usual room around them. */
function stackFor(row: Row, way: Way): Stack {
  const gaps = gapsOf(row, way).toSorted((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)];
  return {
    ...STACK,
    way,
    gap: gap === undefined ? STACK.gap : Math.max(0, Math.round(gap)),
    align: row.length < 2 ? STACK.align : alignOf(row, way),
  };
}

/** Puts shapes before another one of the same stack, or with none after all others. */
export function slotted(page: Page, ids: readonly string[], home: string, before?: string): Page {
  const going = new Set(ids);
  const rest = page.things.filter((thing) => !going.has(thing.id));
  const last = rest.findLastIndex((thing) => thing.parent === home || thing.id === home) + 1;
  const at = before === undefined ? last : rest.findIndex((thing) => thing.id === before);
  const mine = page.things.filter((thing) => going.has(thing.id));
  const things = at === -1 ? page.things : [...rest.slice(0, at), ...mine, ...rest.slice(at)];
  return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
}
const bottom = (line: readonly Shape[]): number =>
  Math.max(...line.map((member) => member.box.y + member.box.height));
/** Before which shape of a stack something goes that is let go at a point of the sheet; none is behind all. */
export function slotAt(
  { family }: Scene,
  { shape, box, rotation }: Placed,
  point: Point,
  without?: ReadonlySet<string>,
): string | undefined {
  if (shape.stack === undefined) return undefined;
  const [axis] = AXES[shape.stack.way];
  const spot = minus(turned(point, middle(box), -rotation), box);
  const members = membersOf(family, shape).filter((member) => without?.has(member.id) !== true);
  const columns = columnsIn(shape) ?? Infinity;
  const isBehind = (member: Shape): boolean => {
    // One that is alone in its line because it is as wide as that has nothing before or behind it but the lines
    const by = spanOf(member, columns) === columns ? 'y' : axis;
    return middle(member.box)[by] > spot[by];
  };
  if (!isWrapped(shape)) return members.find(isBehind)?.id;
  // The first in its line that is behind the point, or else the first of the next line
  const lines: Shape[][] = [];
  members.forEach((member) => {
    const last = lines.at(-1);
    if (last === undefined || member.box.x <= (last.at(-1)?.box.x ?? 0)) lines.push([member]);
    else last.push(member);
  });
  const at = lines.findIndex((line) => spot.y < bottom(line));
  if (at === -1) return undefined;
  return (lines[at]?.find(isBehind) ?? lines[at + 1]?.[0])?.id;
}

/** Copies in a stack stand right after what they were made from. */
export function behindInStack(page: Page, ids: readonly string[], copies: readonly string[]): Page {
  const family = familyOf(page.things);
  const last = page.things.findLast(
    (thing): thing is Shape => ids.includes(thing.id) && thing.kind === 'shape',
  );
  const home = last && stackAround(family, last);
  if (last === undefined || home === undefined) return page;
  const members = membersOf(family, home).map(({ id }) => id);
  return slotted(page, copies, home.id, members[members.indexOf(last.id) + 1]);
}

/** One step for the arrow keys: along the way it changes the order. Nothing when they lie in no stack together. */
export function steppedInStack(page: Page, ids: readonly ThingId[], by: Point): Page | undefined {
  const family = familyOf(page.things);
  const homes = new Set(
    ids.map((id) => {
      const thing = family.byId.get(id);
      return thing?.kind === 'shape' ? stackAround(family, thing) : undefined;
    }),
  );
  const [home] = homes;
  if (home?.stack === undefined || homes.size > 1) return undefined;
  // From line to line there is no other way than along them
  const step = Math.sign(by[AXES[home.stack.way][0]] || (isWrapped(home) ? by.y : 0));
  if (step === 0) return page;
  const members = membersOf(family, home).map(({ id }) => id);
  const places = ids.map((id) => members.indexOf(id));
  if (step < 0) {
    const first = Math.min(...places);
    return first === 0 ? page : slotted(page, ids, home.id, members[first - 1]);
  }
  const last = Math.max(...places);
  return last === members.length - 1 ? page : slotted(page, ids, home.id, members[last + 2]);
}

/** The parts of a table have their places from it. */
const OF_TABLES: ReadonlySet<string> = new Set([TABLE, ROW, CELL]);
export const canStack = (shape: Shape): boolean => canHold(shape) && !OF_TABLES.has(shape.shape);

const reshaped = (page: Page, ids: readonly string[], change: (shape: Shape) => Shape): Page =>
  patched(page, ids, (thing) => (thing.kind === 'shape' ? change(thing) : thing));

const freed = (shape: Shape, side: Side, to?: Sizing[Side]): Shape => ({
  ...shape,
  sizing: withSide(shape.sizing, side, to),
});
const kept = (to: Sizing[Side]): Sizing[Side] => (to === 'fill' ? to : undefined);
/** No stack any more. Its sides keep their lengths, and those that fill another stack still do. */
const unstacked = (shape: Shape): Shape => {
  const { width, height } = shape.sizing ?? {};
  const next = freed(freed(shape, 'width', kept(width)), 'height', kept(height));
  return { ...next, stack: undefined };
};

/** Makes shapes a stack, or with no way one no more: then everything stays where it is. */
export function withWay(page: Page, ids: readonly string[], way: Way | undefined): Page {
  let next = page;
  ids.forEach((id) => {
    const thing = familyOf(page.things).byId.get(id);
    if (thing?.kind !== 'shape' || !canStack(thing)) return;
    const { stack } = thing;
    if (way === undefined) {
      next = reshaped(next, [id], unstacked);
      return;
    }
    if (stack !== undefined) {
      next = withStack(next, [id], { way });
      return;
    }
    const row = membersOf(familyOf(page.things), thing).map(
      ({ id: one, box }) => [one, box] as const,
    );
    const made: Partial<Shape> = {
      container: true,
      stack: stackFor(row, way),
      sizing: row.length === 0 ? thing.sizing : { width: 'content', height: 'content' },
    };
    next = reshaped(next, [id], (one) => ({ ...one, ...made }));
    along(row, way).forEach(([one]) => {
      next = slotted(next, [one], id);
    });
  });
  return next;
}
/** A stack with that many columns; with none, one line after the other. */
export const withGrid = (page: Page, ids: readonly string[], columns: number | undefined): Page =>
  columns === undefined
    ? withStack(page, ids, { columns })
    : withStack(withWay(page, ids, 'row'), ids, { columns: soundSpan(columns) });
export const withStack = (page: Page, ids: readonly string[], change: Partial<Stack>): Page =>
  reshaped(page, ids, (shape) =>
    shape.stack === undefined ? shape : { ...shape, stack: { ...shape.stack, ...change } },
  );

const unfilled = (shape: Shape, side: Side, by: Sizing[Side]): Shape =>
  by === 'fill' ? freed(shape, side) : shape;
/** Whether shapes in a stack keep the place that they were put at. They cannot fill the stack any more then. */
export const withFloats = (page: Page, ids: readonly string[], floats: boolean): Page =>
  reshaped(page, ids, (shape) => {
    if (!floats) return { ...shape, floats: undefined };
    const { width, height } = shape.sizing ?? {};
    return { ...unfilled(unfilled(shape, 'width', width), 'height', height), floats };
  });
/** What the sides of a shape can go by, besides a length of their own. */
export function sizingsFor(family: Family, shape: Shape): { content: boolean; fill: boolean } {
  return {
    content: shape.stack !== undefined || canFitText(shape),
    fill: stackAround(family, shape) !== undefined && shape.rotation === 0,
  };
}
export function withSizing(page: Page, ids: readonly string[], side: Side, to: Sizing[Side]): Page {
  const family = familyOf(page.things);
  const fitting = ids.filter((id) => {
    const thing = family.byId.get(id);
    return thing?.kind === 'shape' && (to === undefined || sizingsFor(family, thing)[to]);
  });
  // A stack cannot go by the length of what goes by that of the stack
  const outer = fitting.flatMap((id) => {
    const thing = family.byId.get(id);
    const stack = thing?.kind === 'shape' ? stackAround(family, thing) : undefined;
    const isAlong = stack?.stack !== undefined && sideAlong(stack.stack) === side;
    return isAlong && to === 'fill' && stack.sizing?.[side] === 'content' ? [stack.id] : [];
  });
  const next = reshaped(page, fitting, (shape) => freed(shape, side, to));
  return reshaped(next, outer, (shape) => freed(shape, side));
}

/** Limits one side of shapes that go by something else than a length of their own; nothing is no limit. */
export const withLimit = (
  page: Page,
  ids: readonly string[],
  [side, limit]: readonly [Side, 'least' | 'most'],
  to: number | undefined,
): Page =>
  reshaped(page, ids, (shape) =>
    shape.sizing?.[side] === undefined
      ? shape
      : { ...shape, sizing: { ...shape.sizing, [LIMITS[side][limit]]: to } },
  );

const isHome = (family: Family, id: string | undefined): boolean => {
  const thing = family.byId.get(id ?? '');
  return thing?.kind === 'layer' || (thing?.kind === 'shape' && thing.container);
};
export function stacking(editor: Editor) {
  /** The chosen shapes that can lie in another one than they do. */
  const loose = (): ThingId[] => {
    const { family, placed } = editor.scene();
    return topmost(editor.page(), editor.selection()).filter((id) => {
      const shape = placed.get(id)?.shape;
      return shape !== undefined && shape.placed === undefined && isHome(family, shape.parent);
    });
  };
  return {
    canFitText: (): boolean =>
      editor.chosen().some((one) => one.kind === 'shape' && one.text.length > 0 && canFitText(one)),
    /** Makes the chosen shapes as large as their texts. The lines of the texts stay as they are. */
    fitText(): void {
      editor.edit((page) => fittedToText(page, editor.selection(), editor.measure));
    },
    canStack: (): boolean => loose().length > 0,
    /** Puts a stack around the chosen shapes, where they stand. */
    stack(): void {
      const row: Row = loose().flatMap((id): [ThingId, Box][] => {
        const box = editor.bounds([id]);
        return box === undefined ? [] : [[id, box]];
      });
      const all = boxAround(
        row.flatMap(([, box]) => [box, { x: box.x + box.width, y: box.y + box.height }]),
      );
      if (all === undefined) return;
      const page = editor.page();
      const { byId } = familyOf(page.things);
      const parents = new Set(row.map(([id]) => byId.get(id)?.parent));
      const home = byId.get([...parents][0] ?? NO_THING);
      const way = wayOf(row);
      const fresh = freshShape(FRAME, editor.layer(), grow(all, STACK.padding.top));
      const frame: Shape = { ...fresh, stack: stackFor(row, way) };
      const ids = along(row, way).map(([id]) => id);
      let next = inserted(page, [frame]);
      // Into the same container first, at the place of the first one: what lies in the frame then comes along
      if (parents.size === 1 && home?.kind === 'shape') next = rehomed(next, [frame.id], home.id);
      next = slotted(next, [frame.id], NO_THING, ids[0]);
      next = rehomed(next, ids, frame.id);
      editor.edit(() => next, { select: [frame.id] });
    },
  };
}
