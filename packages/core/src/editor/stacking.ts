/**
 * Keeps stacks in order: whatever an edit did, afterwards what lies in a stack stands one after the other, and each side
 * that goes by its content or fills its stack is as long as that asks for. Widths come first and heights after them, as
 * a text that is wrapped is as high as its width lets it be. Only what an edit has to do with is looked at: texts are not
 * equally wide on all devices, and an edit elsewhere is no reason to change them.
 */
import { boxFromCorner, sameBox, type Box } from '../canvas/geometry';
import type { Measure } from '../draw/text';
import type { Page, Shape, Thing } from '../model';
import type { Side } from '../shapes/fitting';
import { around, familyOf, type Family } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { patched } from './edits';
import { columnsIn, sideAlong, stackAround, withSide } from './stackParts';
import { PART, roomOf, sizerOf } from './stackSizes';
import { boxByText } from './textSizes';

/** Where along the way each member of a line begins, counted from the edge of the stack. */
function startsOf(shape: Shape, length: number, extents: readonly number[]): number[] {
  const { stack } = shape;
  if (stack === undefined) return [];
  const { start, end } = roomOf(shape, sideAlong(stack));
  const between = stack.gap * (extents.length - 1);
  // What has too little room begins at the start and runs over the end
  const taken = extents.reduce((sum, extent) => sum + extent, between);
  const free = Math.max(0, length - start - end - taken);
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
  let sizing: Shape['sizing'] = now.sizing;
  (['width', 'height'] as const).forEach((side) => {
    if (sizing?.[side] !== undefined && Math.abs(old.box[side] - now.box[side]) > 1e-6)
      sizing = withSide(sizing, side, undefined);
  });
  return sizing === now.sizing ? now : { ...now, sizing };
}

const sameList = (a: readonly Thing[] = [], b: readonly Thing[] = []): boolean =>
  a.length === b.length && a.every((thing, i) => thing === b[i]);
/** What says how long a text is. A shape that is only moved or colored keeps the size it came with in a file. */
const OF_TEXT = [
  'shape',
  'params',
  'text',
  'textLook',
  'sizing',
  'data',
  'placeholders',
  'container',
] as const;
const sameText = (old: Thing | undefined, now: Shape): boolean =>
  old?.kind === 'shape' &&
  old.box.width === now.box.width &&
  old.box.height === now.box.height &&
  OF_TEXT.every((name) => old[name] === now[name]);
/** The shapes that an edit has to do with, and all that they lie in. */
function touchedBy(was: Family, now: Family): Set<string> {
  const found = new Set<string>();
  now.byId.forEach((thing) => {
    if (thing.kind !== 'shape' || (thing.stack === undefined && thing.sizing === undefined)) return;
    const isSame =
      was.byId.get(thing.id) === thing &&
      (thing.stack === undefined || sameList(was.within.get(thing.id), now.within.get(thing.id)));
    if (isSame) return;
    const isKept = thing.stack === undefined && sameText(was.byId.get(thing.id), thing);
    [...(isKept ? [] : [thing]), ...around(now, thing)].forEach((one) => {
      if (one.kind === 'shape') found.add(one.id);
    });
  });
  return found;
}

/** The thing from before when all that is left of an edit is that it was made. */
function unchanged(old: Thing | undefined, now: Thing): Thing {
  if (old === undefined || old === now || old.kind !== 'shape' || now.kind !== 'shape') return now;
  const known = new Map<string, unknown>(Object.entries(old));
  const isSame =
    sameBox(old.box, now.box) &&
    Object.entries(now).every(([name, value]) => name === 'box' || known.get(name) === value) &&
    // What was taken back can be without something that it had
    [...known].every(([name, value]) => value === undefined || name in now);
  return isSame ? old : now;
}

const hasStacks = anyOf(
  (thing) => thing.kind === 'shape' && (thing.stack !== undefined || thing.sizing !== undefined),
);
/** The page after an edit, with the stacks in order that the edit changed. */
export function stacked(before: Page, after: Page, measure: Measure): Page {
  if (before === after || !hasStacks(after.things)) return after;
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
  const { sizeOf, extent, natural, spread, bandsOf, cellsOf, dropsOf } = sizerOf(
    page,
    family,
    marked,
    measure,
  );
  const outer = shapes().filter((shape) => stackAround(family, shape) === undefined);
  (['width', 'height'] as const).forEach((side) => {
    outer.forEach((shape) => {
      spread(shape, side, natural(shape, side));
    });
  });
  const boxes = new Map<string, Box>(
    outer.map((shape) => {
      const { id, box, rotation, stack, textLook } = shape;
      const size = sizeOf(shape);
      return [
        id,
        stack === undefined
          ? boxByText(box, rotation, textLook, size)
          : boxFromCorner(box, rotation, size),
      ];
    }),
  );
  shapes().forEach((shape) => {
    if (shape.stack === undefined || shape.collapsed) return;
    const { stack } = shape;
    const [along, across]: readonly Side[] =
      stack.way === 'row' ? ['width', 'height'] : ['height', 'width'];
    if (along === undefined || across === undefined) return;
    bandsOf(shape).forEach(({ members, start, length }) => {
      const extents = members.map((member) => extent(member, along));
      const columns = columnsIn(shape);
      const starts =
        columns === undefined
          ? startsOf(shape, sizeOf(shape)[along], extents)
          : cellsOf(shape, members, columns).map(
              (cell, i) =>
                cell.start +
                Math.max(0, cell.end - cell.start - (extents[i] ?? 0)) * PART[stack.along],
            );
      const drops = stack.align === 'baseline' && stack.way === 'row' ? dropsOf(members) : [];
      members.forEach((member, i) => {
        const size = sizeOf(member);
        const deep = extent(member, across);
        // A shape that is turned stands in the middle of what it takes
        const first = (starts[i] ?? 0) + ((extents[i] ?? 0) - size[along]) / 2;
        const other =
          start +
          (drops[i] ?? Math.max(0, length - deep) * PART[stack.align]) +
          (deep - size[across]) / 2;
        const [x, y] = stack.way === 'row' ? [first, other] : [other, first];
        boxes.set(member.id, { ...size, x, y });
      });
    });
  });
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
