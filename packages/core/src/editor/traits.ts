/** In what the variants of a component differ: the state of a button, and beside it the size, or whether it has an icon. */
import type { Component, Trait } from '../component';

/** One of the ways in which variants differ, as a panel shows it. */
export type TraitState = {
  /** Which one it is, from 0. */
  readonly at: number;
  /** Empty for the first one until it gets a name. */
  readonly name: string;
  /** The value of the chosen variant, or of the one that the copy is. */
  readonly now: string;
  /** All that there are, each once. */
  readonly values: readonly string[];
};

/** All ways of one variant; the first is always there. */
const traitsOf = ({ kind = '', kindName = '', also = [] }: Component): readonly Trait[] => [
  { name: kindName, value: kind },
  ...also,
];
const valueAt = (component: Component, at: number): string => traitsOf(component)[at]?.value ?? '';

/** What the variants differ in. One of them alone may lack something that a file does not say. */
export function traitStates(all: readonly Component[], now: Component): TraitState[] {
  const longest = all.map(traitsOf).reduce((a, b) => (b.length > a.length ? b : a), traitsOf(now));
  return longest.map(({ name }, at) => ({
    at,
    name,
    now: valueAt(now, at),
    values: [...new Set(all.map((one) => valueAt(one, at)))],
  }));
}

/** The variant with that value which is otherwise most like the one there is now: not all combinations need to exist. */
export function nearestTo<T extends { readonly component: Component }>(
  all: readonly T[],
  now: Component,
  { at, value }: { at: number; value: string },
): T | undefined {
  const own = traitsOf(now);
  const likeness = ({ component }: T): number =>
    own.filter((trait, i) => i !== at && valueAt(component, i) === trait.value).length;
  return all
    .filter(({ component }) => valueAt(component, at) === value)
    .reduce<T | undefined>(
      (best, one) => (best === undefined || likeness(one) > likeness(best) ? one : best),
      undefined,
    );
}

/** Whether two variants are called the same in everything, so that a copy can only become the first of them. */
export const isSameKind = (one: Component, other: Component): boolean => {
  const count = Math.max(traitsOf(one).length, traitsOf(other).length);
  return Array.from({ length: count }, (_, at) => valueAt(one, at) === valueAt(other, at)).every(
    Boolean,
  );
};

/** What it is called in a list, with all in which it differs. */
export const kindOf = (component: Component): string =>
  traitsOf(component)
    .map(({ value }) => value)
    .filter((value) => value !== '')
    .join(' / ');

const withTraits = (component: Component, traits: readonly Trait[]): Component => {
  const [first, ...also] = traits;
  return {
    ...component,
    kind: first?.value,
    kindName: first === undefined || first.name === '' ? undefined : first.name,
    also: also.length === 0 ? undefined : also,
  };
};
const NONE: Trait = { name: '', value: '' };
/** With another name or value for one of them. */
export const withTrait = (component: Component, at: number, change: Partial<Trait>): Component => {
  const own = traitsOf(component);
  const traits = Array.from(
    { length: Math.max(own.length, at + 1) },
    (_, i): Trait => own[i] ?? NONE,
  );
  return withTraits(component, traits.with(at, { ...(own[at] ?? NONE), ...change }));
};
export const withoutTrait = (component: Component, at: number): Component =>
  withTraits(
    component,
    traitsOf(component).filter((_, i) => i !== at),
  );
