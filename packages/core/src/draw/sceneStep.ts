/**
 * What an edit can have changed of how a page is laid out. Most edits, and every step of a drag, change a few things
 * among many: then the others are taken over as they were, without being looked at one by one.
 */
import type { ThingId } from '../brands';
import type { Line, Page, Shape, Thing } from '../model';
import { withInner, type Family } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { changedBetween, placesIn, withChanged } from '../shapes/things';
import { cuts } from './cutting';
import { frosts as isFrosted } from './frosting';
import type { Laid, Scene } from './scene';
import { showsOthers } from './tiling';

export type Step = {
  /** What is painted, in the order it was in before. */
  readonly order: readonly Thing[];
  /** What changed, with all that lies in it. Everything else has its place, unless a line it is on has another way. */
  readonly near: ReadonlySet<ThingId>;
  /** The shapes that stand on lines, in their order: they are placed after those. */
  readonly onLines: readonly ThingId[];
  /** The lines that may have another way now. The others have the one from before, but for these: */
  readonly lines: ReadonlySet<ThingId>;
  /** the lines that asked what is in their way. They have another one only where the answer is another. */
  readonly asking: ReadonlySet<ThingId>;
  /** The lines that end at a line. They are laid after all others, in this order. */
  readonly atLines: ReadonlySet<ThingId>;
};

/** What a step has to know of all lines and shapes. It stays true from step to step, or says a little more than there is. */
type Ties = {
  /** The lines at each shape. */
  readonly at: ReadonlyMap<ThingId, readonly ThingId[]>;
  /** Those that end at a line. They are laid last, in this order. */
  readonly atLines: ReadonlySet<ThingId>;
  /** Those that asked what is in their way. */
  readonly asking: ReadonlySet<ThingId>;
  readonly onLines: readonly ThingId[];
  /** Whether a line hops over others, and whether a frame cuts something off. */
  readonly hops: boolean;
  readonly cuts: boolean;
  /** Whether something is blurred that lies behind a shape, or is the pattern of another one. */
  readonly frosts: boolean;
  /** Stands for the scene, without holding it: each one would hold the one before, and so all of a drag. */
  readonly token: object;
  /** What is another than in the scene before this one. */
  readonly since?: { readonly token: object; readonly ids: readonly ThingId[] };
};
const known = new WeakMap<Scene['lines'], Ties>();
const frosts = (shape: Shape): boolean => isFrosted(shape) || showsOthers(shape);

/** With more changed than this part of the page, laying all of it out anew takes no longer. */
const MOST = 0.5;

const sameEnds = (a: Line, b: Line): boolean =>
  a.from.thing === b.from.thing &&
  a.to.thing === b.to.thing &&
  a.ties === b.ties &&
  a.lanes === b.lanes;
/** Whether both are painted at the same time, and in the same things. */
function sameStanding(was: Thing, now: Thing): boolean {
  if (was.id !== now.id || was.parent !== now.parent || was.hidden !== now.hidden) return false;
  if (was.number !== now.number) return false;
  if (was.kind === 'shape')
    return now.kind === 'shape' && was.shape === now.shape && was.collapsed === now.collapsed;
  return was.kind === 'line' ? now.kind === 'line' && sameEnds(was, now) : now.kind === was.kind;
}
export const jumps = ({ line, ruled }: Laid): boolean => (ruled ?? line).jump !== undefined;
export const endsOnLine = (family: Family, line: Line): boolean =>
  [line.from.thing, line.to.thing].some(
    (id) => id !== undefined && family.byId.get(id)?.kind === 'line',
  );

type Laying = Pick<Scene, 'family' | 'placed' | 'lines'>;
function tiesOf({ family, placed, lines }: Laying): Ties {
  const before = known.get(lines);
  if (before !== undefined) return before;
  const at = new Map<ThingId, ThingId[]>();
  const [atLines, asking] = [new Set<ThingId>(), new Set<ThingId>()];
  // oxlint-disable-next-line no-restricted-syntax -- goes through all lines of the page during a drag
  for (const [id, laid] of lines) {
    if (endsOnLine(family, laid.line)) atLines.add(id);
    if (laid.asked !== undefined) asking.add(id);
    // oxlint-disable-next-line no-restricted-syntax -- one or two shapes for each line of the page
    for (const shape of new Set([
      laid.from?.shape.id,
      laid.to?.shape.id,
      ...(laid.line.ties ?? []),
    ])) {
      if (shape === undefined) continue;
      const list = at.get(shape);
      if (list === undefined) at.set(shape, [id]);
      else list.push(id);
    }
  }
  const holding = [...lines.keys()].filter((id) => family.within.has(id));
  const on = withInner(family, holding);
  const now = {
    at,
    atLines,
    asking,
    onLines: on.size === 0 ? [] : [...placed.keys()].filter((id) => on.has(id)),
    hops: lines.values().some(jumps),
    cuts: placed.values().some(({ shape }) => cuts(shape)),
    frosts: placed.values().some(({ shape }) => frosts(shape)),
    token: {},
  };
  known.set(lines, now);
  return now;
}
/** Whether any line of the scene hops, or any frame cuts. */
export const signsOf = (laying: Laying): Pick<Ties, 'hops' | 'cuts' | 'frosts'> => tiesOf(laying);

/** The same set while no other line asks: there may be as many as there are lines. */
function askingWith(before: ReadonlySet<ThingId>, laid: readonly Laid[]): ReadonlySet<ThingId> {
  const more = laid.flatMap(({ line, asked }) => (asked === undefined ? [] : [line.id]));
  return more.every((id) => before.has(id)) ? before : new Set([...before, ...more]);
}

/** Keeps what is known of the lines, for the step after this one. `again` are those that were laid in this one. */
export function keepTies(
  before: Scene,
  now: Laying,
  { near, onLines }: Step,
  again: readonly Line[],
): void {
  const ties = tiesOf(before);
  const laid = again.flatMap(({ id }) => now.lines.get(id) ?? []);
  const isNear = (does: (shape: Shape) => boolean): boolean =>
    near.values().some((id) => {
      const shape = now.placed.get(id)?.shape;
      return shape !== undefined && does(shape);
    });
  known.set(now.lines, {
    ...ties,
    asking: askingWith(ties.asking, laid),
    hops: ties.hops || laid.some(jumps),
    cuts: ties.cuts || isNear(cuts),
    frosts: ties.frosts || isNear(frosts),
    token: {},
    since: {
      token: ties.token,
      ids: [...new Set([...near, ...onLines, ...again.map(({ id }) => id)])].filter(
        (id) =>
          before.placed.get(id) !== now.placed.get(id) ||
          before.lines.get(id) !== now.lines.get(id),
      ),
    },
  });
}
/** What is another in the scene that was laid out right after that one; nothing when it was not, or as a whole. */
export function changedSince(before: Scene, now: Scene): readonly ThingId[] | undefined {
  const { token, since, hops, frosts: goesByOthers } = tiesOf(now);
  // Where a line hops goes by all the others, and so does what is seen through a shape
  if (hops || goesByOthers || since === undefined)
    return token === tiesOf(before).token ? [] : undefined;
  return since.token === tiesOf(before).token ? since.ids : undefined;
}

/** The places in the list of things where another one is now. */
function changedIn(before: Page, page: Page): readonly number[] {
  const found = changedBetween(before.things, page.things);
  if (found !== undefined) return found;
  return page.things.flatMap((now, i) => (now === before.things[i] ? [] : [i]));
}
/** Nothing when more may be another than what lies in the changed things: then the page is laid out as a whole. */
export function stepFrom(before: Scene, page: Page, family: Family): Step | undefined {
  const { things, name, rules } = before.page;
  if (things.length !== page.things.length || name !== page.name || rules !== page.rules)
    return undefined;
  const changed = changedIn(before.page, page);
  if (changed.length > page.things.length * MOST) return undefined;
  const places = placesIn(before.order);
  const order = new Map<number, Thing>();
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first thing that changed too much for a step
  for (const i of changed) {
    const [was, now] = [things[i], page.things[i]];
    // The cells of a table draw their lines together
    if (was === undefined || now === undefined || !sameStanding(was, now) || isInTable(family, now))
      return undefined;
    const place = places.get(now.id);
    if (place !== undefined) order.set(place, now);
  }
  const near = withInner(
    family,
    changed.flatMap((i) => page.things[i]?.id ?? []),
  );
  const ties = tiesOf(before);
  const moved = [...near, ...ties.onLines].flatMap((id) => ties.at.get(id) ?? []);
  const own = [...near].filter((id) => before.lines.has(id));
  const lines = new Set([...own, ...moved]).difference(ties.atLines);
  return {
    order: withChanged(before.order, order),
    near,
    onLines: ties.onLines,
    lines,
    asking: ties.asking.difference(ties.atLines),
    atLines: ties.atLines,
  };
}
const isInTable = (family: Family, thing: Thing): boolean =>
  thing.kind === 'shape' && spotOf(family, thing) !== undefined;
