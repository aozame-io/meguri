/** Brings two states of a drawing together that were both made from the same one, by two people or by a person and an AI. */
import { alike } from './comparing';
import type { Diagram } from './model';

export type Merged = {
  readonly diagram: Diagram;
  /** The things and pages where both had changed the same in two ways. They are as in `mine`. */
  readonly both: readonly string[];
};
type Named = { readonly id: string };
type Parts = Readonly<Record<string, unknown>>;

const isParts = (value: unknown): value is Parts =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNamed = (value: unknown): value is Named =>
  isParts(value) && typeof value['id'] === 'string';
const isList = (value: unknown): value is readonly Named[] =>
  Array.isArray(value) && value.every(isNamed);
/** Of these each part is a change of its own. The parts of anything else mean something only together. */
const LOOSE = new Set(['box', 'look', 'textLook', 'params']);

const idsOf = (list: readonly Named[]): readonly string[] => list.map(({ id }) => id);
const byId = <T extends Named>(list: readonly T[]) => new Map(list.map((one) => [one.id, one]));

/** All ids, in the order of the one who changed that. What only the other one has comes behind what it follows there. */
function inOrder(
  base: readonly string[],
  mine: readonly string[],
  theirs: readonly string[],
): readonly string[] {
  const known = new Set(theirs);
  const before = new Set(base);
  const isMoved = !alike(
    theirs.filter((id) => before.has(id)),
    base.filter((id) => known.has(id)),
  );
  const [lead, other] = isMoved ? [theirs, mine] : [mine, theirs];
  const order = [...lead];
  const there = new Set(lead);
  other.forEach((id, i) => {
    if (there.has(id)) return;
    order.splice(i === 0 ? 0 : order.indexOf(other[i - 1] ?? '') + 1, 0, id);
    there.add(id);
  });
  return order;
}

function merging() {
  const both = new Set<string>();
  /** `at` is the thing or page that is told when it cannot be both. */
  const merge = (base: unknown, mine: unknown, theirs: unknown, at: string, name = ''): unknown => {
    if (mine === theirs || alike(theirs, base) || alike(mine, theirs)) return mine;
    if (alike(mine, base)) return theirs;
    if (isList(mine) && isList(theirs)) return lists(isList(base) ? base : [], mine, theirs, at);
    if (isParts(mine) && isParts(theirs) && isParts(base) && (isNamed(mine) || LOOSE.has(name)))
      return parts(base, mine, theirs, at);
    both.add(at);
    return mine;
  };
  const parts = (base: Parts, mine: Parts, theirs: Parts, at: string): Parts => {
    const names = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])];
    return Object.fromEntries(
      names.map((name) => [name, merge(base[name], mine[name], theirs[name], at, name)]),
    );
  };
  const lists = (
    base: readonly Named[],
    mine: readonly Named[],
    theirs: readonly Named[],
    at: string,
  ): readonly Named[] => {
    const [was, own, other] = [base, mine, theirs].map(byId);
    const found = new Map(
      inOrder(idsOf(base), idsOf(mine), idsOf(theirs)).map((id) => {
        const old = was?.get(id);
        const [a, b] = [own?.get(id), other?.get(id)];
        // One took it away: it is gone, unless the other one has changed it since
        if (a === undefined || b === undefined) {
          const left = a ?? b;
          const isGone = old !== undefined && alike(left, old);
          if (old !== undefined && !isGone) both.add(id);
          return [id, isGone ? undefined : left];
        }
        return [id, merge(old, a, b, isNamed(a) ? id : at)];
      }),
    );
    // What something still lies in or leads to is not gone
    const need = (one: unknown): void => {
      if (!isParts(one)) return;
      const ends = [one['from'], one['to']].map((end) => (isParts(end) ? end['thing'] : undefined));
      [one['parent'], ...ends].forEach((id) => {
        if (typeof id !== 'string' || !found.has(id) || found.get(id) !== undefined) return;
        const back = own?.get(id) ?? other?.get(id);
        found.set(id, back);
        need(back);
      });
    };
    [...found.values()].forEach(need);
    return [...found.values()].filter(isNamed);
  };
  return { both, merge };
}

/**
 * `mine` with what `theirs` has changed since `base`. Things are the same when they have the same id. Nothing that only one of them
 * did is lost.
 */
export function mergedWith(base: Diagram, mine: Diagram, theirs: Diagram): Merged {
  if (alike(mine, base)) return { diagram: theirs, both: [] };
  const { both, merge } = merging();
  // With an id the drawing itself is brought together part by part, as its pages are
  const whole = merge({ ...base, id: '' }, { ...mine, id: '' }, { ...theirs, id: '' }, '');
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both are drawings, and each part of the result is a part of one of them
  const { id: _, ...diagram } = whole as Diagram & Named;
  return { diagram, both: [...both] };
}
