/**
 * Mind maps: a shape that is the middle of one, and all that comes from it by lines. After each edit every branch has its
 * place again. Where things stand says their order, so what is dragged between two others stays there.
 */
import type { ThingId } from '../brands';
import { middle, type Box } from '../canvas/geometry';
import { broken, measureOn, type Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { GAP } from '../layout/graph';
import { onBothSides } from '../layout/trees';
import type { Line, Page, Shape, Thing } from '../model';
import { canFitText } from '../shapes/fitting';
import { familyOf } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { boxFor } from '../written/sizes';
import { branchesOf, type Branch } from './branches';
import { patched } from './edits';
import { canBeLaidOut } from './layouts';
import { treeEnds } from './treeEnds';

export type Mind = {
  readonly root: Shape;
  /** All of it, each after the one that it comes from. */
  readonly all: readonly Shape[];
  /** The way to each, but to the middle. */
  readonly into: ReadonlyMap<ThingId, Branch>;
  /** What comes from each, from the top down; from the middle, first what is on its right. */
  readonly next: ReadonlyMap<ThingId, readonly Shape[]>;
};
const MIND_GAP = GAP / 2;
/** Longer texts go on in the next line. */
const LONGEST = 200;

const isRoot = (thing: Thing): thing is Shape => thing.kind === 'shape' && thing.mind === true;
const hasMinds = anyOf(isRoot);
export const isLeftOf = (root: Shape, shape: Shape): boolean =>
  middle(shape.box).x < middle(root.box).x;

function mindFrom(root: Shape, from: ReadonlyMap<ThingId, readonly Branch[]>): Mind {
  const into = new Map<ThingId, Branch>();
  const next = new Map<ThingId, readonly Shape[]>();
  const all = [root];
  // oxlint-disable-next-line no-restricted-syntax -- the list grows while it is gone through
  for (const shape of all) {
    const own = (from.get(shape.id) ?? []).filter(({ to }) => to !== root && !into.has(to.id));
    own.forEach((branch) => {
      into.set(branch.to.id, branch);
    });
    const sideOf = (one: Shape): number => (shape === root && isLeftOf(root, one) ? 1 : 0);
    const shapes = own
      .map(({ to }) => to)
      .toSorted((a, b) => sideOf(a) - sideOf(b) || middle(a.box).y - middle(b.box).y);
    next.set(shape.id, shapes);
    all.push(...shapes);
  }
  return { root, all, into, next };
}

const known = new WeakMap<Page['things'], readonly Mind[]>();
export function mindsOn(page: Page): readonly Mind[] {
  if (!hasMinds(page.things)) return [];
  const before = known.get(page.things);
  if (before !== undefined) return before;
  // The first line to a shape is the one it hangs on: another one later is only a reference
  const into = new Map<ThingId, Branch>();
  branchesOf(page, familyOf(page.things)).forEach((branch) => {
    if (!into.has(branch.to.id) && canBeLaidOut(branch.to)) into.set(branch.to.id, branch);
  });
  const from = Map.groupBy(into.values(), (branch) => branch.from.id);
  const minds = page.things.filter(isRoot).map((root) => mindFrom(root, from));
  // One that hangs on another one is a part of it
  const inner = new Set(minds.flatMap(({ all }) => all.slice(1)));
  const own = minds.filter(({ root }) => !inner.has(root));
  known.set(page.things, own);
  return own;
}
export const mindOf = (page: Page, id: string | undefined): Mind | undefined =>
  mindsOn(page).find(({ all }) => all.some((shape) => shape.id === id));

/** A shape of a mind map and all that comes from it. */
export function branchOf({ next }: Pick<Mind, 'next'>, id: ThingId): ThingId[] {
  return [id, ...(next.get(id) ?? []).flatMap((shape) => branchOf({ next }, shape.id))];
}
/** With all that comes from those that are in a mind map. */
export function withBranches(page: Page, ids: readonly ThingId[]): readonly ThingId[] {
  const minds = mindsOn(page);
  if (minds.length === 0) return ids;
  return [
    ...new Set(
      ids.flatMap((id) => {
        const mind = minds.find(({ all }) => all.some((shape) => shape.id === id));
        return mind === undefined ? [id] : branchOf(mind, id);
      }),
    ),
  ];
}

/** As large as its text asks for. */
export function sizeFor(shape: Shape, measure: Measure, least = 0): Pick<Box, 'width' | 'height'> {
  const lines = broken(shape.text, shape.textLook, measure, Math.max(LONGEST, least));
  const width = Math.max(0, ...lines.map((line) => line.width));
  return boxFor(shape.shape, { width, height: heightOf(lines) });
}
/** One that somebody gave another size only gets larger. */
function fitted(was: Shape, now: Shape, measure: Measure): Shape {
  const { box } = now;
  const [old, size] = [sizeFor(was, measure), sizeFor(now, measure)];
  const isOwn = old.width !== box.width || old.height !== box.height;
  const wide = isOwn ? sizeFor(now, measure, box.width - 24) : size;
  const width = isOwn ? Math.max(box.width, wide.width) : size.width;
  const height = isOwn ? Math.max(box.height, wide.height) : size.height;
  const { x, y } = middle(box);
  return { ...now, box: { x: x - width / 2, y: y - height / 2, width, height } };
}
function textsFitted(before: Page, page: Page, measure: Measure): Page {
  const was = familyOf(before.things).byId;
  const own = measureOn(page, measure);
  const ids = mindsOn(page).flatMap(({ all }) =>
    all.flatMap((shape) => {
      const old = was.get(shape.id);
      return old === undefined || old === shape || old.text === shape.text ? [] : [shape.id];
    }),
  );
  return patched(page, ids, (thing) => {
    const old = was.get(thing.id);
    if (thing.kind !== 'shape' || old?.kind !== 'shape' || !canFitText(thing)) return thing;
    return fitted(old, thing, own);
  });
}

const same = (a: Line['from']['at'], b: Line['from']['at']): boolean =>
  a?.x === b?.x && a?.y === b?.y;
function inPlace(page: Page, { root, next, into }: Mind): Page {
  // What is folded away keeps its place beside the others until it is seen again
  const seen = [root];
  // oxlint-disable-next-line no-restricted-syntax -- the list grows while it is gone through
  for (const shape of seen) if (!shape.collapsed) seen.push(...(next.get(shape.id) ?? []));
  const numbers = new Map(seen.map(({ id }, i) => [id, i]));
  const numbersOf = (shapes: readonly Shape[] = []): number[] =>
    shapes.flatMap(({ id }) => numbers.get(id) ?? []);
  const first = next.get(root.id) ?? [];
  const places = onBothSides(
    seen.map(({ box }) => box),
    { root: 0, next: seen.map(({ id }) => numbersOf(next.get(id))) },
    [
      numbersOf(first.filter((shape) => !isLeftOf(root, shape))),
      numbersOf(first.filter((shape) => isLeftOf(root, shape))),
    ],
    MIND_GAP,
  );
  const center = middle(root.box);
  const boxes = new Map(
    seen.map(({ id, box }, i): [ThingId, Box] => {
      const { x, y } = places[i] ?? { x: 0, y: 0 };
      const to = {
        x: Math.round(center.x + x - box.width / 2),
        y: Math.round(center.y + y - box.height / 2),
      };
      // Half a pixel is no other place
      const isThere = Math.abs(to.x - box.x) <= 1 && Math.abs(to.y - box.y) <= 1;
      return [id, isThere || i === 0 ? box : { ...box, ...to }];
    }),
  );
  const lines = new Map(
    [...into.values()].map(({ line, from, to }) => [line.id, [from.id, to.id] as const]),
  );
  return patched(page, [...boxes.keys(), ...lines.keys()], (thing) => {
    if (thing.kind === 'shape') {
      const box = boxes.get(thing.id);
      return box === undefined || box === thing.box ? thing : { ...thing, box };
    }
    if (thing.kind !== 'line') return thing;
    const [a, b] = (lines.get(thing.id) ?? []).map((id) => boxes.get(id));
    const ends = a && b && treeEnds('mind', MIND_GAP, a, b);
    if (ends === undefined) return thing;
    const { from, to, via } = thing;
    if (via.length === 0 && same(from.at, ends[0]) && same(to.at, ends[1])) return thing;
    return { ...thing, via: [], from: { ...from, at: ends[0] }, to: { ...to, at: ends[1] } };
  });
}

/** Whether nothing of it is another thing than before. */
function isAsBefore(before: Page, { all, into, root }: Mind): boolean {
  const old = mindsOn(before).find((one) => one.root === root);
  return (
    old?.all.length === all.length &&
    all.every((shape, i) => shape === old.all[i]) &&
    into.values().every(({ line, to }) => old.into.get(to.id)?.line === line)
  );
}
/** The page after an edit, with its mind maps in order. */
export function mindsKept(before: Page, after: Page, measure: Measure): Page {
  if (before === after || !hasMinds(after.things)) return after;
  const page = textsFitted(before, after, measure);
  return mindsOn(page)
    .filter((mind) => !isAsBefore(before, mind))
    .reduce(inPlace, page);
}
/** What a single branch comes from. */
export function trunkOf(page: Page, [id, ...others]: readonly ThingId[]): ThingId[] {
  const from =
    others.length === 0 && id !== undefined ? mindOf(page, id)?.into.get(id)?.from : undefined;
  return from === undefined ? [] : [from.id];
}
