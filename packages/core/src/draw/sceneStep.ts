/**
 * What an edit can have changed of how a page is laid out. Most edits, and every step of a drag, change a few things
 * among many: then the others are taken over as they were, without being looked at one by one.
 */
import type { Line, Page, Thing } from '../model';
import { withInner, type Family } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import type { Scene } from './scene';

export type Step = {
  /** What is painted, in the order it was in before. */
  readonly order: readonly Thing[];
  /** What changed, with all that lies in it. Everything else has its place, unless a line it is on has another way. */
  readonly near: ReadonlySet<string>;
  /** The shapes that stand on lines: they are placed after those. */
  readonly onLines: ReadonlySet<string>;
};

/** With more changed than this part of the page, laying all of it out anew takes no longer. */
const MOST = 0.5;

const sameEnds = (a: Line, b: Line): boolean =>
  a.from.thing === b.from.thing && a.to.thing === b.to.thing;
/** Whether both are painted at the same time, and in the same things. */
function sameStanding(was: Thing, now: Thing): boolean {
  if (was.id !== now.id || was.parent !== now.parent || was.hidden !== now.hidden) return false;
  if (was.kind === 'shape')
    return now.kind === 'shape' && was.shape === now.shape && was.collapsed === now.collapsed;
  return was.kind === 'line' ? now.kind === 'line' && sameEnds(was, now) : now.kind === was.kind;
}

/** Nothing when more may be another than what lies in the changed things: then the page is laid out as a whole. */
export function stepFrom(before: Scene, page: Page, family: Family): Step | undefined {
  const { things, name, rules } = before.page;
  if (things.length !== page.things.length || name !== page.name || rules !== page.rules)
    return undefined;
  const changed = new Set<string>();
  for (const [i, now] of page.things.entries()) {
    const was = things[i];
    if (was === now) continue;
    // The cells of a table draw their lines together
    if (was === undefined || !sameStanding(was, now) || isInTable(family, now)) return undefined;
    changed.add(now.id);
  }
  if (changed.size > page.things.length * MOST) return undefined;
  const holding = [...before.lines.keys()].filter((id) => family.within.has(id));
  return {
    order: before.order.map((thing) =>
      changed.has(thing.id) ? (family.byId.get(thing.id) ?? thing) : thing,
    ),
    near: withInner(family, changed),
    onLines: withInner(family, holding),
  };
}
const isInTable = (family: Family, thing: Thing): boolean =>
  thing.kind === 'shape' && spotOf(family, thing) !== undefined;
