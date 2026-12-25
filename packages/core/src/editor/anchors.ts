/**
 * What shapes in a container do when that gets another size: they stay at the side that they are held to, or grow with
 * it. One that says nothing stays where it is, seen from the corner at the start.
 */
import { sameBox, type Box } from '../canvas/geometry';
import type { Page, Shape } from '../model';
import { familyOf, type Family } from '../shapes/place';
import { CELL, ROW } from '../shapes/tables';
import { anyOf } from '../shapes/things';
import type { Anchor, Anchors, Sizing } from '../stack';
import { patched } from './edits';
import { stackAround } from './stackParts';

type Size = { readonly width: number; readonly height: number };
/** Shorter than this, nothing could be seen or grabbed. */
const LEAST = 1;

/** The container that a shape can be held to a side of. In a stack, that finds the place. */
export function anchorHome(family: Family, shape: Shape): Shape | undefined {
  const home = family.byId.get(shape.parent ?? '');
  return home?.kind === 'shape' &&
    home.shape !== 'group' &&
    shape.placed === undefined &&
    shape.shape !== CELL &&
    shape.shape !== ROW &&
    stackAround(family, shape) === undefined
    ? home
    : undefined;
}

/** Where a length begins and how long it is, after what it lies in went from one length to another. */
function along(
  [start, length]: readonly [number, number],
  anchor: Anchor | undefined,
  [from, to]: readonly [number, number],
  isFree: boolean,
): readonly [number, number] {
  const by = to - from;
  if (anchor === undefined || by === 0 || from <= 0) return [start, length];
  if (anchor === 'end') return [start + by, length];
  if (anchor === 'center') return [start + by / 2, length];
  if (anchor === 'both') return isFree ? [start, Math.max(LEAST, length + by)] : [start, length];
  const part = to / from;
  if (isFree) return [start * part, Math.max(LEAST, length * part)];
  // Its middle keeps its place when the length is not to change
  return [(start + length / 2) * part - length / 2, length];
}

/** The box of a shape after what it lies in went from one size to another. */
export function anchoredBox({ box, anchors, sizing, rotation }: Shape, from: Size, to: Size): Box {
  if (anchors === undefined) return box;
  // The sides of one that is turned do not go along with those around it
  const isFree = (side: keyof Sizing): boolean => sizing?.[side] === undefined && rotation === 0;
  const [x, width] = along([box.x, box.width], anchors.x, [from.width, to.width], isFree('width'));
  const [y, height] = along(
    [box.y, box.height],
    anchors.y,
    [from.height, to.height],
    isFree('height'),
  );
  return { x, y, width, height };
}

const shapeIn = (family: Family, id: string): Shape | undefined => {
  const thing = family.byId.get(id);
  return thing?.kind === 'shape' ? thing : undefined;
};

const hasAnchors = anyOf((thing) => thing.kind === 'shape' && thing.anchors !== undefined);
/**
 * The page after an edit, with what is held to the sides of a container that got another size. `base` is the page that
 * the sizes are counted from: before the first of several edits that are one step, so that a number that is typed digit
 * by digit does not squeeze things for good.
 */
export function anchored(base: Page, before: Page, after: Page): Page {
  if (before === after || !hasAnchors(after.things)) return after;
  const [first, was, now] = [base, before, after].map((page) => familyOf(page.things));
  if (first === undefined || was === undefined || now === undefined) return after;
  const boxes = new Map<string, Box>();
  const visit = (shape: Shape): void => {
    const [old, start] = [shapeIn(was, shape.id), shapeIn(first, shape.id)];
    const size = boxes.get(shape.id) ?? shape.box;
    const isSame = old?.box.width === size.width && old.box.height === size.height;
    // Folding hides what lies in it, and changes nothing there
    const isOpen = [old, start, shape].every((one) => one !== undefined && !one.collapsed);
    (now.within.get(shape.id) ?? []).forEach((inner) => {
      if (inner.kind !== 'shape') return;
      const [last, own] = [shapeIn(was, inner.id), shapeIn(first, inner.id)];
      if (
        !isSame &&
        isOpen &&
        start !== undefined &&
        inner.anchors !== undefined &&
        last?.parent === shape.id &&
        own?.parent === shape.id &&
        // What the edit itself gave another place has that
        sameBox(last.box, inner.box) &&
        anchorHome(now, inner) !== undefined
      ) {
        const box = anchoredBox({ ...inner, box: own.box }, start.box, size);
        if (!sameBox(box, inner.box)) boxes.set(inner.id, box);
      }
      visit(inner);
    });
  };
  after.things.forEach((thing) => {
    if (thing.kind === 'shape' && now.byId.get(thing.parent ?? '')?.kind !== 'shape') visit(thing);
  });
  return patched(after, boxes.keys(), (thing) => {
    const box = boxes.get(thing.id);
    return thing.kind === 'shape' && box !== undefined ? { ...thing, box } : thing;
  });
}

type Axis = keyof Anchors;
const SIDES = { x: 'width', y: 'height' } as const;
/** Holds shapes to a side of what they lie in; none is the side at the start. */
export function withAnchor(
  page: Page,
  ids: readonly string[],
  axis: Axis,
  to: Anchor | undefined,
): Page {
  const family = familyOf(page.things);
  return patched(page, ids, (thing) => {
    if (thing.kind !== 'shape' || anchorHome(family, thing) === undefined) return thing;
    const next = { ...thing.anchors, [axis]: to };
    const isLoose = next.x === undefined && next.y === undefined;
    const sizing = { ...thing.sizing, [SIDES[axis]]: undefined };
    // What grows with the container has no other length to go by
    const isFree = sizing.width === undefined && sizing.height === undefined;
    const grows = to === 'both' || to === 'scale';
    return {
      ...thing,
      anchors: isLoose ? undefined : next,
      sizing: grows ? (isFree ? undefined : sizing) : thing.sizing,
    };
  });
}
