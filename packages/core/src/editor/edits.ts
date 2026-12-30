/** The edits of a page. Each takes a page and gives a new one, and knows nothing of the screen. */
import { NO_THING, ThingId, sure } from '../brands';
import { add, turned, type Point } from '../canvas/geometry';
import type { Component } from '../component';
import { forCopies } from '../file/actions';
import { newId } from '../id';
import type { End, Line, Look, Page, RichText, Shape, TextLook, Thing } from '../model';
import { sourcesRenamed } from '../paint';
import { worded } from '../runs';
import { around, familyOf, withInner } from '../shapes/place';
import { changedAt, linesAt, placesOf } from '../shapes/things';
import type { Deed } from '../trigger';
import { followed } from './following';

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
export const moved = (page: Page, ids: readonly ThingId[], by: Point): Page =>
  by.x === 0 && by.y === 0 ? page : movedApart(page, new Map(ids.map((id) => [id, by])));
/** Moves each of the things its own way. A line goes along where both of its ends go the very same one. */
export function movedApart(page: Page, ways: ReadonlyMap<ThingId, Point>): Page {
  const chosen = new Map([...ways].filter(([, by]) => by.x !== 0 || by.y !== 0));
  // What stands in line already is no step to go back to
  if (chosen.size === 0) return page;
  const family = familyOf(page.things);
  const going = new Map<string, Point>();
  chosen.forEach((by, id) => {
    withInner(family, [id]).forEach((inner) => {
      going.set(inner, by);
    });
  });
  const at = placesOf(page.things, chosen.keys()).union(linesAt(page.things, going.keys()));
  return changedAt(page, at, (thing) => {
    // What lies in something that moves goes along by itself
    if (going.has(thing.id) && around(family, thing).some((outer) => chosen.has(outer.id)))
      return thing;
    if (thing.kind === 'line') {
      const [from, to] = [thing.from, thing.to].map((end) => going.get(end.thing ?? ''));
      const way = chosen.get(thing.id) ?? (from === to ? from : undefined);
      if (way === undefined && thing.follows === true && thing.via.length > 0)
        return followed(thing, family, (id) => going.get(id ?? ''));
      return way === undefined ? thing : movedLine(thing, way);
    }
    const by = chosen.get(thing.id);
    if (thing.kind === 'layer' || by === undefined) return thing;
    const own = turned(by, { x: 0, y: 0 }, -turnAround(page, thing));
    return { ...thing, box: { ...thing.box, ...add(thing.box, own) } };
  });
}

/** The things with what lies in them, and the lines that end at any of those. */
function withLines(page: Page, ids: Iterable<ThingId>): Set<string> {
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
export function removed(page: Page, ids: readonly ThingId[]): Page {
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
export function copied(page: Page, ids: readonly ThingId[]): Thing[] {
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
export type IsMain = (id: ThingId) => boolean;
/**
 * The things under new ids, in `parent` where they lay in something that did not come along. A second one of a component
 * is a copy of it; in a drawing that does not have the component, it is the component.
 */
export function renamed(things: readonly Thing[], parent: ThingId, isMain: IsMain): Thing[] {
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
  const roleOf = ({ id, role, copyOf }: Thing): ThingId | undefined => {
    if (varied.has(id)) return role ?? id;
    // In a copy it says what it stands for there, though it is a copy of something else
    return copyOf === undefined || linked.has(id) ? undefined : role;
  };
  const originalOf = ({ id, copyOf }: Thing): ThingId | undefined => {
    if (linked.has(id)) return id;
    return copyOf === undefined || linked.has(copyOf) ? copyOf : (ids.get(copyOf) ?? copyOf);
  };
  const idOf = (id: ThingId | undefined): ThingId | undefined =>
    id === undefined ? undefined : ids.get(id);
  const made = ({ component }: Shape): Component | undefined => {
    if (component?.press === undefined && component?.hover === undefined) return component;
    const { press = NO_THING, hover = NO_THING } = component;
    const [pressed, hovered] = [ids.get(press) ?? press, ids.get(hover) ?? hover];
    return {
      ...component,
      press: pressed === NO_THING ? undefined : pressed,
      hover: hovered === NO_THING ? undefined : hovered,
    };
  };
  /** A video that came along is meant by its new id. */
  const directing = (deed: Deed): Deed =>
    deed.does === 'film' && deed.film !== undefined
      ? { ...deed, film: idOf(deed.film) ?? deed.film }
      : deed;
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
        look: sourcesRenamed(thing.look, (id) => idOf(id) ?? id),
        ...(thing.deeds === undefined ? {} : { deeds: thing.deeds.map(directing) }),
        component: linked.has(thing.id) ? undefined : made(thing),
        // The component itself is handed over, and not each of its copies
        ...(common.copyOf === thing.copyOf
          ? {}
          : { exports: undefined, ready: undefined, note: undefined }),
      };
    return {
      ...thing,
      ...common,
      from: { ...thing.from, thing: idOf(thing.from.thing) },
      to: { ...thing.to, thing: idOf(thing.to.thing) },
      ties: thing.ties?.map((id) => sure(ThingId, idOf(id) ?? id)),
    };
  });
}

/** The page with other ids for some things, and all that names those going by the new ones. */
export function renewed(
  page: Page,
  taken: readonly string[],
): { page: Page; idOf: (id: ThingId) => ThingId } {
  const fresh = new Map(taken.map((id) => [id, newId()]));
  const idOf = (id: ThingId): ThingId => fresh.get(id) ?? id;
  if (fresh.size === 0) return { page, idOf };
  const maybe = (id: ThingId | undefined): ThingId | undefined =>
    id === undefined ? undefined : idOf(id);
  const things = page.things.map((thing): Thing => {
    const link = thing.link === undefined ? undefined : forCopies(thing.link, idOf);
    const common = { id: idOf(thing.id), parent: maybe(thing.parent), link };
    if (thing.kind === 'layer') return { ...thing, ...common };
    if (thing.kind === 'shape')
      return { ...thing, ...common, look: sourcesRenamed(thing.look, idOf) };
    const { from, to } = thing;
    return {
      ...thing,
      ...common,
      from: { ...from, thing: maybe(from.thing) },
      to: { ...to, thing: maybe(to.thing) },
    };
  });
  const comments = page.comments?.map((comment) => ({ ...comment, on: maybe(comment.on) }));
  const measures = page.measures?.map(({ from, to }) => ({ from: idOf(from), to: idOf(to) }));
  const opening = page.opening && {
    ...page.opening,
    link: forCopies(page.opening.link, idOf),
  };
  return { page: { ...page, things, comments, measures, opening }, idOf };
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

export type Side = 'n' | 'e' | 's' | 'w';

export const named = (page: Page, id: string, name: string): Page =>
  page.id === id ? { ...page, name } : page;

/** The lines of some shapes, given to another one. One from it to itself would say nothing, and goes with them. */
export function retied(page: Page, from: readonly string[], to: ThingId): Page {
  const old = new Set(from);
  const end = (one: End): End =>
    one.thing !== undefined && old.has(one.thing) ? { ...one, thing: to, at: undefined } : one;
  const things = page.things.map((thing): Thing => {
    if (thing.kind !== 'line') return thing;
    const next = { ...thing, from: end(thing.from), to: end(thing.to) };
    const isLoop = next.from.thing === to && next.to.thing === to;
    return isLoop ? thing : next;
  });
  return { ...page, things };
}
