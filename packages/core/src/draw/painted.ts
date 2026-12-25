/** What of a page is painted, and in which order. */
import type { Line, Thing } from '../model';
import { around, seenAs, type Family } from '../shapes/place';

/** A line within a container that is folded, though it may itself lie outside of it. */
function isFoldedIn(family: Family, { from, to }: Line): boolean {
  if (from.thing === undefined || to.thing === undefined) return false;
  const [a, b] = [seenAs(family, from.thing), seenAs(family, to.thing)];
  return a === b && (a !== from.thing || b !== to.thing);
}
/** A line of which an end is at something hidden: it would lead to nothing that is seen. */
const isLoose = (family: Family, { from, to }: Line): boolean =>
  [from.thing, to.thing].some((id) => {
    const end = id === undefined ? undefined : family.byId.get(id);
    return end !== undefined && [end, ...around(family, end)].some(({ hidden }) => hidden);
  });
/** Things in the order they are painted: what lies in a thing comes right after it. */
export function painted(family: Family): Thing[] {
  const out: Thing[] = [];
  const seen = new Set<string>();
  const left = [...(family.within.get(undefined) ?? [])].toReversed();
  // oxlint-disable-next-line no-restricted-syntax -- a stack that grows while it is worked off
  for (let thing = left.pop(); thing !== undefined; thing = left.pop()) {
    if (seen.has(thing.id)) continue;
    seen.add(thing.id);
    if (thing.hidden) continue;
    if (thing.kind === 'line' && (isFoldedIn(family, thing) || isLoose(family, thing))) continue;
    out.push(thing);
    if (thing.kind === 'shape' && thing.collapsed) continue;
    left.push(...(family.within.get(thing.id) ?? []).toReversed());
  }
  return out;
}
