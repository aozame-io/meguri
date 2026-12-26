/** What the args of a story say about its props: for a catalog of any framework, also one whose components say nothing. */
import type { CatalogProp, PartDetails, Props, PropValue, StoryFacts } from '@meguri-dev/core';

import { entryIn, isEntry, listIn, textIn, type Entry } from './json';

export type StoryArgs = { readonly id: string; readonly args: Entry; readonly argTypes: Entry };

const isValue = (value: unknown): value is PropValue =>
  ['string', 'number', 'boolean'].includes(typeof value);
const valuesIn = (args: Entry): Props =>
  Object.fromEntries(
    Object.entries(args).flatMap(([name, value]) => (isValue(value) ? [[name, value]] : [])),
  );

const KINDS: Readonly<Record<string, CatalogProp['kind']>> = {
  string: 'text',
  number: 'number',
  boolean: 'boolean',
};
/** As a field for it, when it has a value that a field can hold. */
function propOf(name: string, argType: Entry, value: unknown): CatalogProp[] {
  const isShown = argType['control'] !== false && entryIn(argType, 'table')['disable'] !== true;
  if (!isShown || argType['action'] !== undefined) return [];
  const options = listIn(argType, 'options').filter((one) => isValue(one));
  const kind =
    options.length > 0
      ? 'choice'
      : KINDS[isValue(value) ? typeof value : textIn(argType['type'], 'name')];
  return kind === undefined ? [] : [{ name, kind, options }];
}

/** The same details, with the props that the stories have beside those that are known, and what each story really gives. */
export function withArgs(details: PartDetails, stories: readonly StoryArgs[]): PartDetails {
  const known = new Set(details.props.map(({ name }) => name));
  const found = stories.flatMap(({ args, argTypes }) =>
    [...new Set([...Object.keys(argTypes), ...Object.keys(args)])].flatMap((name) =>
      propOf(name, entryIn(argTypes, name), args[name]),
    ),
  );
  const more = new Map(
    found.filter(({ name }) => !known.has(name)).map((prop) => [prop.name, prop] as const),
  );
  return {
    ...details,
    props: [...details.props, ...more.values()],
    stories: new Map([
      ...details.stories,
      ...stories.map(({ id, args }): [string, StoryFacts] => [
        id,
        { ...details.stories.get(id), given: valuesIn(args) },
      ]),
    ]),
  };
}
export const argsIn = (id: string, args: unknown, argTypes: unknown): StoryArgs => ({
  id,
  args: isEntry(args) ? args : {},
  argTypes: isEntry(argTypes) ? argTypes : {},
});
