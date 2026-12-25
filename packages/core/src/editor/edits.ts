/** The edits of a page. Each takes a page and gives a new one, and knows nothing of the screen. */
import { add, turned, type Point } from '../canvas/geometry';
import type { Component } from '../component';
import { newId } from '../id';
import {
  type End,
  endAt,
  type Line,
  type Look,
  type Page,
  type RichText,
  type Shape,
  type TextLook,
  type Thing,
} from '../model';
import { worded } from '../runs';
import { around, familyOf, withInner } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { changedAt, linesAt, placesOf } from '../shapes/things';

export const patched = (page: Page, ids: Iterable<string>, change: (thing: Thing) => Thing): Page =>
  changedAt(page, placesOf(page.things, ids), change);

export const inserted = (page: Page, things: readonly Thing[]): Page =>
  things.length === 0 ? page : { ...page, things: [...page.things, ...things] };

/** How far the thing a shape lies in is turned: a move on the sheet is another one inside it. */
export const turnAround = (page: Page, thing: Thing): number =>
  around(familyOf(page.things), thing).reduce(
    (sum, outer) => sum + (outer.kind === 'shape' ? outer.rotation : 0),
    0,
  );

/** A line that is only between things has nothing of its own to move. */
export const movedLine = (line: Line, by: Point): Line =>
  line.via.length === 0 && line.from.point === undefined && line.to.point === undefined
    ? line
    : withPointsMoved(line, by);
const withPointsMoved = (line: Line, by: Point): Line => ({
  ...line,
  via: line.via.map((point) => add(point, by)),
  from:
    line.from.point === undefined ? line.from : { ...line.from, point: add(line.from.point, by) },
  to: line.to.point === undefined ? line.to : { ...line.to, point: add(line.to.point, by) },
});

/** Moves the things, with what lies in them, and the corners of the lines between them. */
export function moved(page: Page, ids: readonly string[], by: Point): Page {
  if (by.x === 0 && by.y === 0) return page;
  const family = familyOf(page.things);
  const chosen = new Set(ids);
  const going = withInner(family, ids);
  const at = placesOf(page.things, ids).union(linesAt(page.things, going));
  return changedAt(page, at, (thing) => {
    // What lies in something that moves goes along by itself
    if (going.has(thing.id) && around(family, thing).some((outer) => chosen.has(outer.id)))
      return thing;
    if (thing.kind === 'line') {
      const isBetween =
        thing.from.thing !== undefined &&
        thing.to.thing !== undefined &&
        going.has(thing.from.thing) &&
        going.has(thing.to.thing);
      return chosen.has(thing.id) || isBetween ? movedLine(thing, by) : thing;
    }
    if (thing.kind === 'layer' || !chosen.has(thing.id)) return thing;
    const own = turned(by, { x: 0, y: 0 }, -turnAround(page, thing));
    return { ...thing, box: { ...thing.box, ...add(thing.box, own) } };
  });
}

/** The things with what lies in them, and the lines that end at any of those. */
function withLines(page: Page, ids: Iterable<string>): Set<string> {
  const found = withInner(familyOf(page.things), ids);
  const ends = page.things.filter(
    (thing) =>
      thing.kind === 'line' &&
      !found.has(thing.id) &&
      [thing.from.thing, thing.to.thing].some((id) => id !== undefined && found.has(id)),
  );
  // Such a line may itself carry texts, or be what another line ends at
  return ends.length === 0 ? found : withLines(page, [...found, ...ends.map((thing) => thing.id)]);
}

/** Takes the things away, with what lies in them and the lines that end at them. */
export function removed(page: Page, ids: readonly string[]): Page {
  if (ids.length === 0) return page;
  const gone = withLines(page, ids);
  const things = page.things.filter((thing) => !gone.has(thing.id));
  return things.length === page.things.length ? page : { ...page, things };
}

export type Place = 'front' | 'back' | 'forward' | 'backward';
/** Moves things before or behind the others that lie in the same thing. */
export function ordered(page: Page, ids: readonly string[], to: Place): Page {
  const chosen = new Set(ids);
  const parents = new Set(
    page.things.filter((thing) => chosen.has(thing.id)).map((thing) => thing.parent),
  );
  const things = [...page.things];
  parents.forEach((parent) => {
    const spots = things.flatMap((thing, at) => (thing.parent === parent ? [at] : []));
    const now = spots.flatMap((at) => things[at] ?? []);
    const next = arranged(now, chosen, to);
    spots.forEach((at, i) => {
      const thing = next[i];
      if (thing !== undefined) things[at] = thing;
    });
  });
  return things.every((thing, at) => thing === page.things[at]) ? page : { ...page, things };
}
function arranged(now: readonly Thing[], chosen: ReadonlySet<string>, to: Place): Thing[] {
  const [mine, others] = [
    now.filter((thing) => chosen.has(thing.id)),
    now.filter((thing) => !chosen.has(thing.id)),
  ];
  if (to === 'front') return [...others, ...mine];
  if (to === 'back') return [...mine, ...others];
  // One step: each changes places with its neighbor, from the side they go to
  const list = to === 'forward' ? now.toReversed() : [...now];
  // oxlint-disable-next-line no-restricted-syntax -- swaps neighbors in the list, and each swap counts for the next
  for (let i = 1; i < list.length; i += 1) {
    const [a, b] = [list[i - 1], list[i]];
    if (a !== undefined && b !== undefined && chosen.has(b.id) && !chosen.has(a.id)) {
      list[i - 1] = b;
      list[i] = a;
    }
  }
  return to === 'forward' ? list.toReversed() : list;
}

/** What is copied: the things, all that lies in them, and the lines between them. */
export function copied(page: Page, ids: readonly string[]): Thing[] {
  const family = familyOf(page.things);
  const inside = withInner(family, ids);
  page.things.forEach((thing) => {
    if (
      thing.kind === 'line' &&
      thing.from.thing !== undefined &&
      thing.to.thing !== undefined &&
      inside.has(thing.from.thing) &&
      inside.has(thing.to.thing)
    )
      withInner(family, [thing.id]).forEach((id) => {
        inside.add(id);
      });
  });
  return page.things.filter((thing) => thing.kind !== 'layer' && inside.has(thing.id));
}

/** Whether the drawing that copies come into has a component of that id. */
export type IsMain = (id: string) => boolean;
/**
 * The things under new ids, in `parent` where they lay in something that did not come along. A second one of a component
 * is a copy of it; in a drawing that does not have the component, it is the component.
 */
export function renamed(things: readonly Thing[], parent: string, isMain: IsMain): Thing[] {
  const ids = new Map(things.map((thing) => [thing.id, newId()]));
  const mains = things.filter(
    (thing) => thing.kind === 'shape' && thing.component !== undefined && isMain(thing.id),
  );
  const linked = withInner(
    familyOf(things),
    mains.map(({ id }) => id),
  );
  const varied = withInner(
    familyOf(things),
    things.flatMap((thing) =>
      thing.kind === 'shape' && thing.component?.set !== undefined && !linked.has(thing.id)
        ? [thing.id]
        : [],
    ),
  );
  const roleOf = ({ id, role }: Thing): string | undefined =>
    varied.has(id) ? (role ?? id) : undefined;
  const originalOf = ({ id, copyOf }: Thing): string | undefined => {
    if (linked.has(id)) return id;
    return copyOf === undefined || linked.has(copyOf) ? copyOf : (ids.get(copyOf) ?? copyOf);
  };
  const idOf = (id: string | undefined): string | undefined =>
    id === undefined ? undefined : ids.get(id);
  const made = ({ component }: Shape): Component | undefined => {
    if (component?.press === undefined && component?.hover === undefined) return component;
    const { press = '', hover = '' } = component;
    const [pressed, hovered] = [ids.get(press) ?? press, ids.get(hover) ?? hover];
    return { ...component, press: pressed || undefined, hover: hovered || undefined };
  };
  return things.map((thing): Thing => {
    const common = {
      id: ids.get(thing.id) ?? newId(),
      parent: idOf(thing.parent) ?? parent,
      copyOf: originalOf(thing),
      role: roleOf(thing),
    };
    if (thing.kind === 'layer') return { ...thing, ...common };
    if (thing.kind === 'shape')
      return {
        ...thing,
        ...common,
        component: linked.has(thing.id) ? undefined : made(thing),
        // The component itself is handed over, and not each of its copies
        exports: common.copyOf === thing.copyOf ? thing.exports : undefined,
      };
    return {
      ...thing,
      ...common,
      from: { ...thing.from, thing: idOf(thing.from.thing) },
      to: { ...thing.to, thing: idOf(thing.to.thing) },
    };
  });
}

/** The page with other ids for some things, and all that names those going by the new ones. */
export function renewed(
  page: Page,
  taken: readonly string[],
): { page: Page; idOf: (id: string) => string } {
  const fresh = new Map(taken.map((id) => [id, newId()]));
  const idOf = (id: string): string => fresh.get(id) ?? id;
  if (fresh.size === 0) return { page, idOf };
  const maybe = (id: string | undefined): string | undefined =>
    id === undefined ? undefined : idOf(id);
  const things = page.things.map((thing): Thing => {
    const common = { id: idOf(thing.id), parent: maybe(thing.parent) };
    if (thing.kind !== 'line') return { ...thing, ...common };
    const { from, to } = thing;
    return {
      ...thing,
      ...common,
      from: { ...from, thing: maybe(from.thing) },
      to: { ...to, thing: maybe(to.thing) },
    };
  });
  const comments = page.comments?.map((comment) => ({ ...comment, on: maybe(comment.on) }));
  return { page: { ...page, things, comments }, idOf };
}

export const withLook = (page: Page, ids: readonly string[], look: Partial<Look>): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'layer' ? thing : { ...thing, look: { ...thing.look, ...look } },
  );
export const withTextLook = (page: Page, ids: readonly string[], look: Partial<TextLook>): Page =>
  patched(page, ids, (thing) =>
    thing.kind === 'layer' ? thing : { ...thing, textLook: { ...thing.textLook, ...look } },
  );
export const withText = (page: Page, id: string, text: RichText): Page =>
  patched(page, [id], (thing) => worded(thing, text));
export const withLine = (page: Page, ids: readonly string[], change: Partial<Line>): Page =>
  patched(page, ids, (thing) => (thing.kind === 'line' ? { ...thing, ...change } : thing));

const BESIDE = 60;
export type Side = 'n' | 'e' | 's' | 'w';
const TO: Readonly<Record<Side, Point>> = {
  n: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
};
/** A copy of the shape on one side of it, with a line from the one to the other. */
export function continuedTo(
  page: Page,
  id: string,
  side: Side,
  lineOf: (parent: string, from: End, to: End) => Line,
): { page: Page; id: string } | undefined {
  const family = familyOf(page.things);
  const from = family.byId.get(id);
  if (spotOf(family, from) !== undefined) return undefined;
  if (from?.kind !== 'shape' || from.parent === undefined || from.placed !== undefined)
    return undefined;
  const way = TO[side];
  const { width, height } = from.box;
  const by = { x: way.x * (width + BESIDE), y: way.y * (height + BESIDE) };
  // Beside those that were made this way before
  const across = { x: Math.abs(way.y) * (width + 20), y: Math.abs(way.x) * (height + 20) };
  const others = (family.within.get(from.parent) ?? []).filter((thing) => thing.kind === 'shape');
  let spot = add(from.box, by);
  // oxlint-disable-next-line no-restricted-syntax -- goes on until a place is free
  while (others.some(({ box }) => Math.hypot(box.x - spot.x, box.y - spot.y) < 1))
    spot = add(spot, across);
  const copy: Shape = {
    ...from,
    id: newId(),
    text: [],
    box: { ...from.box, ...spot },
    component: undefined,
    role: undefined,
    told: undefined,
    exports: undefined,
    copyOf: from.component === undefined ? from.copyOf : from.id,
  };
  const line = lineOf(from.parent, endAt(id), endAt(copy.id));
  return { page: inserted(page, [copy, line]), id: copy.id };
}

export const named = (page: Page, id: string, name: string): Page =>
  page.id === id ? { ...page, name } : page;
