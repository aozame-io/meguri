/** Components and their copies in a file. In a style they are words of our own, which diagrams.net keeps. */
import { MEANINGS, type Means, type Told } from '../about';
import { ASKS, asksNothing, type Asks } from '../asks';
import type { ThingId } from '../brands';
import type { Component, Trait } from '../component';
import type { Thing } from '../model';
import type { Find } from './find';
import { flag, list, oneOf, partsOf, string, thingId, type Read } from './values';

const readTrait: Read<Trait> = (value, at) => {
  const { need } = partsOf(value, at);
  return { name: need('name', string), value: need('value', string) };
};
export const readComponent: Read<Component> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    name: get('name', string, ''),
    note: get<string | undefined>('note', string, undefined),
    site: get<string | undefined>('site', string, undefined),
    set: get<ThingId | undefined>('set', thingId, undefined),
    kind: get<string | undefined>('kind', string, undefined),
    kindName: get<string | undefined>('kindName', string, undefined),
    also: get<Trait[] | undefined>('also', list(readTrait), undefined),
    press: get<ThingId | undefined>('press', thingId, undefined),
    hover: get<ThingId | undefined>('hover', thingId, undefined),
  };
};

/** A style ends a value at `;`, and may hold no line breaks. */
const said = (text: string | undefined): string | undefined =>
  text === undefined ? undefined : encodeURIComponent(text);
function heard(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const idIn = (text: string): ThingId => thingId(heard(text), 'a style');

/** Names and values as in the address of a web page: either may hold any sign. */
const traitsOf = (text: string): Trait[] =>
  [...new URLSearchParams(text)].map(([name, value]) => ({ name, value }));
const traitsIn = (traits: readonly Trait[] | undefined): string | undefined =>
  traits === undefined || traits.length === 0
    ? undefined
    : new URLSearchParams(traits.map(({ name, value }) => [name, value])).toString();

export function componentOf(find: Find): Component | undefined {
  if (find('meguriComponent') !== '1') return undefined;
  const [set, kind] = [find('meguriSet'), find('meguriKind')];
  const [kindName, also] = [find('meguriKindName'), find('meguriTraits')];
  const [note, site] = [find('meguriNote'), find('meguriSite')];
  const [press, hover] = [find('meguriPress'), find('meguriHover')];
  return {
    name: heard(find('meguriName') ?? ''),
    ...(note === undefined ? {} : { note: heard(note) }),
    ...(site === undefined ? {} : { site: heard(site) }),
    ...(set === undefined ? {} : { set: idIn(set) }),
    ...(kind === undefined ? {} : { kind: heard(kind) }),
    ...(kindName === undefined ? {} : { kindName: heard(kindName) }),
    ...(also === undefined ? {} : { also: traitsOf(heard(also)) }),
    ...(press === undefined ? {} : { press: idIn(press) }),
    ...(hover === undefined ? {} : { hover: idIn(hover) }),
  };
}
export const componentIn = (
  component: Component | undefined,
): Record<string, string | undefined> => ({
  meguriComponent: component === undefined ? undefined : '1',
  meguriName: component === undefined || component.name === '' ? undefined : said(component.name),
  meguriNote: said(component?.note),
  meguriSite: said(component?.site),
  meguriSet: said(component?.set),
  meguriKind: said(component?.kind),
  meguriKindName: said(component?.kindName),
  meguriTraits: said(traitsIn(component?.also)),
  meguriPress: said(component?.press),
  meguriHover: said(component?.hover),
});

export const readTold: Read<Told> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    text: get<string | undefined>('text', string, undefined),
    key: get<string | undefined>('key', string, undefined),
  };
};

export const readMeans: Read<Means> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const was = get<unknown>('was', (one) => one, undefined);
  const as = need('as', oneOf(...MEANINGS));
  if (was === undefined) return { as };
  return { as, was: typeof was === 'string' ? was : JSON.stringify(was) };
};
/** In a file of our own, how it was can be read as all else there. */
export function meansAs({ as, was }: Means): unknown {
  if (was === undefined) return { as };
  try {
    return { as, was: JSON.parse(was) as unknown };
  } catch {
    return { as, was };
  }
}

export const readAsks: Read<Asks | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  const [words, shown, swap] = ASKS.map((kind) => get<string | undefined>(kind, string, undefined));
  const asks = { words, shown, swap, slot: get<boolean | undefined>('slot', flag, undefined) };
  return asksNothing(asks) ? undefined : asks;
};
const ASK_KEYS = { words: 'meguriAskWords', shown: 'meguriAskShown', swap: 'meguriAskSwap' };
export function asksOf(find: Find): Pick<Thing, 'asks'> {
  const [words, shown, swap] = ASKS.map((kind) => {
    const name = find(ASK_KEYS[kind]);
    return name === undefined ? undefined : heard(name);
  });
  const asks = { words, shown, swap, slot: find('meguriPlace') === '1' ? true : undefined };
  return asksNothing(asks) ? {} : { asks };
}
export const asksIn = (asks: Asks = {}): Record<string, string | undefined> => ({
  ...Object.fromEntries(ASKS.map((kind) => [ASK_KEYS[kind], said(asks[kind])])),
  meguriPlace: asks.slot === true ? '1' : undefined,
});

type Links = 'copyOf' | 'role' | 'told' | 'means' | 'name';

export function linksOf(find: Find): Pick<Thing, Links> {
  const [id = '', role = ''] = [find('meguriCopyOf'), find('meguriRole')];
  const name = find('meguriTitle') ?? '';
  const [text, key] = [find('meguriSource'), find('meguriSourceKey')];
  const as = MEANINGS.find((one) => one === find('meguriMeans'));
  const was = find('meguriWas');
  return {
    ...(id === '' ? {} : { copyOf: idIn(id) }),
    ...(role === '' ? {} : { role: idIn(role) }),
    ...(name === '' ? {} : { name: heard(name) }),
    ...(text === undefined && key === undefined
      ? {}
      : {
          told: {
            text: text === undefined ? undefined : heard(text),
            key: key === undefined ? undefined : heard(key),
          },
        }),
    ...(as === undefined ? {} : { means: was === undefined ? { as } : { as, was: heard(was) } }),
  };
}
export const linksIn = ({
  copyOf,
  role,
  told,
  means,
  name,
}: Pick<Thing, Links>): Record<string, string | undefined> => ({
  meguriCopyOf: said(copyOf),
  meguriRole: said(role),
  meguriTitle: said(name),
  meguriSource: said(told?.text),
  meguriSourceKey: said(told?.key),
  meguriMeans: means?.as,
  meguriWas: said(means?.was),
});
