/** How a copy goes from one variant of its component to another: the things that stand for the same become each other. */
import type { ThingId } from '../brands';
import type { Page, Thing } from '../model';
import { familyOf, withInner } from '../shapes/place';
import { patched } from './edits';
import { alike } from './likeness';
import { mainsOf, type Main, type Pages } from './linking';

/** The component that a thing is a copy of in the end, also where it lies in a copy of another one. */
export function originIn(diagram: Pages): (thing: Thing) => Main | undefined {
  const mains = new Map(mainsOf(diagram).map((main) => [main.shape.id, main]));
  const parts = new Map(
    [...mains.values()].flatMap((main) => main.things.map((one) => [one.id, one])),
  );
  return (thing) => {
    const seen = new Set<string>();
    let id = thing.copyOf;
    // oxlint-disable-next-line no-restricted-syntax -- goes from copy to copy up to the component
    while (id !== undefined && !seen.has(id)) {
      const main = mains.get(id);
      if (main !== undefined) return main;
      seen.add(id);
      id = parts.get(id)?.copyOf;
    }
    return undefined;
  };
}

/** The copy as a direct one of its component, with what lies in it. */
function direct(page: Page, copy: ThingId, main: Main, diagram: Pages): Page {
  const parts = new Map(
    mainsOf(diagram).flatMap((one) => one.things.map((part) => [part.id, part])),
  );
  const inside = withInner(familyOf(page.things), [copy]);
  let next = page;
  const linkNow = (): string | undefined => next.things.find(({ id }) => id === copy)?.copyOf;
  // oxlint-disable-next-line no-restricted-syntax -- follows the copies one level at a time
  for (let link = linkNow(); link !== undefined && link !== main.shape.id; link = linkNow())
    next = patched(next, inside, (thing) =>
      thing.copyOf === undefined ? thing : { ...thing, copyOf: parts.get(thing.copyOf)?.copyOf },
    );
  return next;
}

export const roleOf = ({ id, role }: Thing): ThingId => role ?? id;
/** One variant as if its things were those of the other that stand for the same. */
function seenAs(from: Main, to: Main): { main: Main; idOf: (id: ThingId) => ThingId } {
  const known = new Map(
    to.things
      .slice(1)
      .toReversed()
      .map((thing) => [roleOf(thing), thing.id]),
  );
  const ids = new Map([[from.shape.id, to.shape.id]]);
  from.things.slice(1).forEach((thing) => {
    const id = known.get(roleOf(thing));
    if (id === undefined) return;
    ids.set(thing.id, id);
    // Each stands for one, though something in a variant may have been copied there
    known.delete(roleOf(thing));
  });
  const idOf = (id: ThingId): ThingId => ids.get(id) ?? id;
  const maybe = (id: ThingId | undefined): ThingId | undefined =>
    id === undefined ? undefined : idOf(id);
  const seen = (thing: Thing): Thing => {
    const common = { id: idOf(thing.id), parent: maybe(thing.parent) };
    if (thing.kind !== 'line') return { ...thing, ...common };
    return {
      ...thing,
      ...common,
      from: { ...thing.from, thing: maybe(thing.from.thing) },
      to: { ...thing.to, thing: maybe(thing.to.thing) },
    };
  };
  const things = from.things.map(seen);
  const shape = { ...from.shape, id: to.shape.id };
  const main = { ...from, shape, things, ids: new Set(things.map(({ id }) => id)) };
  return { main: { ...main, family: familyOf(things) }, idOf };
}

/** The page with a copy of one variant made one of another. What was changed in the copy stays as it is. */
export function switched(
  before: Page,
  copy: ThingId,
  { diagram, from, to }: { diagram: Pages; from: Main; to: Main },
): Page {
  const page = direct(before, copy, from, diagram);
  const { main: old, idOf } = seenAs(from, to);
  const inside = withInner(familyOf(page.things), [copy]);
  const linked = patched(page, inside, (thing) =>
    thing.copyOf !== undefined && from.ids.has(thing.copyOf)
      ? { ...thing, copyOf: idOf(thing.copyOf) }
      : thing,
  );
  return alike(linked, copy, { old, main: to });
}
