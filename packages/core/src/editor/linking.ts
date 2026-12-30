/**
 * Keeps copies like their components: what an edit changed in a component is changed in its copies too, on all pages. A
 * copy that was changed itself keeps that: a value goes along only while it is the same as the component had before.
 * So nothing has to be written down about what a copy has of its own.
 */
import type { ThingId } from '../brands';
import type { Kit } from '../kit';
import type { Diagram, Page, Shape, Thing } from '../model';
import { around, familyOf, withInner, type Family } from '../shapes/place';
import { anyOf } from '../shapes/things';
import { alike } from './likeness';

/** A component with all that lies in it, in the order of the page. */
export type Main = {
  readonly page: string;
  readonly shape: Shape;
  readonly family: Family;
  /** Itself first. */
  readonly things: readonly Thing[];
  readonly ids: ReadonlySet<string>;
};
type Known = {
  readonly mains: ReadonlyMap<string, Main>;
  /** What a copy can stand for. Those in a component come before others of the same id, on another page. */
  readonly byId: ReadonlyMap<string, Thing>;
};

const isMain = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.component !== undefined;

const found = new WeakMap<Page['things'], readonly Main[]>();
function mainsOn(page: Page): readonly Main[] {
  const before = found.get(page.things);
  if (before?.every((main) => main.page === page.id) === true) return before;
  const family = familyOf(page.things);
  const mains = page.things.filter(isMain).map((shape): Main => {
    const ids = withInner(family, [shape.id]);
    const inside = page.things.filter((thing) => thing !== shape && ids.has(thing.id));
    return { page: page.id, shape, family, things: [shape, ...inside], ids };
  });
  found.set(page.things, mains);
  return mains;
}
const known = new WeakMap<Diagram['pages'], WeakMap<readonly Kit[], Known>>();
const NO_KITS: readonly Kit[] = [];
/** All that is needed of a drawing to find its components. */
export type Pages = Pick<Diagram, 'kits' | 'pages'>;
const allMains = ({ pages, kits = NO_KITS }: Pages): Main[] =>
  [...pages, ...kits.map((kit) => kit.page)].flatMap(mainsOn);
function knownIn(diagram: Pages): Known {
  const { pages, kits = NO_KITS } = diagram;
  const byKits = known.get(pages) ?? new WeakMap<readonly Kit[], Known>();
  known.set(pages, byKits);
  const before = byKits.get(kits);
  if (before !== undefined) return before;
  const mains = new Map(
    allMains(diagram)
      .toReversed()
      .map((main) => [main.shape.id, main]),
  );
  let byId: Known['byId'] | undefined;
  const next: Known = {
    mains,
    // Only for drawings with copies
    get byId() {
      byId ??= new Map(
        [
          ...pages.flatMap((page) => page.things),
          ...[...mains.values()].flatMap((main) => main.things),
        ].map((thing) => [thing.id, thing]),
      );
      return byId;
    },
  };
  byKits.set(kits, next);
  return next;
}

/** The components of a drawing by their ids, from the first page on, and then those of its kits. */
export const mainsOf = (diagram: Pages): Main[] => {
  const { mains } = knownIn(diagram);
  return allMains(diagram).filter((main) => mains.get(main.shape.id) === main);
};

/** The copy that a thing is or lies in, the nearest one, with its component. */
export function copyAround(
  diagram: Diagram,
  family: Family,
  thing: Thing,
): { copy: Shape; main: Main } | undefined {
  const { mains } = knownIn(diagram);
  return [thing, ...around(family, thing)].flatMap((one) => {
    const main = mains.get(one.copyOf ?? '');
    return main !== undefined && one.kind === 'shape' ? [{ copy: one, main }] : [];
  })[0];
}

/** Whether a component holds another one, or a copy of it, however deep. */
function reaches(mains: Known['mains'], from: Main, to: string): boolean {
  const seen = new Set<string>();
  const left = [from];
  // oxlint-disable-next-line no-restricted-syntax -- a stack that grows while it is worked off
  for (let main = left.pop(); main !== undefined; main = left.pop()) {
    if (main.ids.has(to)) return true;
    if (seen.has(main.shape.id)) continue;
    seen.add(main.shape.id);
    left.push(...main.things.flatMap(({ copyOf }) => mains.get(copyOf ?? '') ?? []));
  }
  return false;
}

/** Whether a copy lies in a component that is itself made of the one it is a copy of. */
const isEndless = (thing: Thing, own: string, outer: readonly Thing[], { mains }: Known): boolean =>
  outer.some((one) => {
    const [main, home] = [mains.get(own), mains.get(one.id)];
    return main !== undefined && home?.ids.has(thing.id) === true && reaches(mains, main, one.id);
  });

/** What a thing is a copy of after an edit, that may have moved it or taken away what it was a copy of. */
function linkOf(thing: Thing, family: Family, was: Known, is: Known): ThingId | undefined {
  const { copyOf } = thing;
  if (copyOf === undefined) return undefined;
  const outer = around(family, thing);
  const own = is.mains.get(copyOf);
  if (own !== undefined) {
    if (!isEndless(thing, copyOf, outer, is)) return copyOf;
    // Of those that make the circle, it is the one that has just come that has to go
    const stood = outer
      .filter(isMain)
      .every(({ id }) => was.mains.get(id)?.ids.has(thing.id) === true);
    const isSame = was.byId.get(thing.id)?.copyOf === copyOf;
    if (stood && isSame && !isEndless(thing, copyOf, outer, was)) return copyOf;
  }
  const isPart =
    own === undefined &&
    outer.some(({ copyOf: whole = '' }) => {
      const [before, main] = [was.mains.get(whole), is.mains.get(whole)];
      return main !== undefined && (main.ids.has(copyOf) || before?.ids.has(copyOf) === true);
    });
  if (isPart) return copyOf;
  // One that lay in another component is itself a copy of something there, which it goes by from now on
  const original = is.byId.get(copyOf) ?? was.byId.get(copyOf);
  return original === undefined ? copyOf : original.copyOf;
}

function linked(page: Page, was: Known, is: Known): Page {
  const family = familyOf(page.things);
  const things = page.things.map((thing) => {
    const copyOf = linkOf(thing, family, was, is);
    return copyOf === thing.copyOf ? thing : { ...thing, copyOf };
  });
  return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
}

const sameThings = (a: readonly Thing[], b: readonly Thing[]): boolean =>
  a.length === b.length && a.every((thing, i) => thing === b[i]);

function followed(before: Diagram, now: Diagram): Diagram {
  const [was, is] = [knownIn(before), knownIn(now)];
  const changed = [...is.mains.values()].flatMap((main) => {
    const old = was.mains.get(main.shape.id);
    return old === undefined || sameThings(old.things, main.things) ? [] : [{ old, main }];
  });
  const pages = now.pages.map((page) => {
    if (!hasCopies(page)) return page;
    let next = linked(page, was, is);
    changed.forEach(({ old, main }) => {
      next.things.forEach(({ id, copyOf }) => {
        if (copyOf === main.shape.id) next = alike(next, id, { old, main });
      });
    });
    return next;
  });
  return pages.every((page, i) => page === now.pages[i]) ? now : { ...now, pages };
}

const areCopies = anyOf((thing) => thing.copyOf !== undefined);
const hasCopies = ({ things }: Page): boolean => areCopies(things);

/** Components in components are followed one after the other. A file may hold what never comes to an end. */
const MOST = 12;
/**
 * The drawing after an edit, with the copies like their components again. `inOrder` puts a page in order that changed by
 * that, as every edit of a page does.
 */
export function withCopies(
  before: Diagram,
  after: Diagram,
  inOrder: (was: Page, now: Page) => Page,
): Diagram {
  let now = after;
  if (before === after || !after.pages.some(hasCopies)) return after;
  // oxlint-disable-next-line no-restricted-syntax -- follows components in components until nothing changes
  for (let i = 0; i < MOST; i += 1) {
    const next = followed(before, now);
    if (next === now) break;
    const last = now;
    const pages = next.pages.map((page, at) => {
      const old = last.pages[at];
      return old === undefined || old === page ? page : inOrder(old, page);
    });
    now = { ...next, pages };
  }
  return now;
}
