/** Components and their copies in a file. In a style they are words of our own, which diagrams.net keeps. */
import type { Told } from '../about';
import type { Component } from '../component';
import type { Thing } from '../model';
import type { Find } from './find';
import { partsOf, string, type Read } from './values';

export const readComponent: Read<Component> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    name: get('name', string, ''),
    set: get<string | undefined>('set', string, undefined),
    kind: get<string | undefined>('kind', string, undefined),
    press: get<string | undefined>('press', string, undefined),
    hover: get<string | undefined>('hover', string, undefined),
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

export function componentOf(find: Find): Component | undefined {
  if (find('meguriComponent') !== '1') return undefined;
  const [set, kind] = [find('meguriSet'), find('meguriKind')];
  const [press, hover] = [find('meguriPress'), find('meguriHover')];
  return {
    name: heard(find('meguriName') ?? ''),
    ...(set === undefined ? {} : { set: heard(set) }),
    ...(kind === undefined ? {} : { kind: heard(kind) }),
    ...(press === undefined ? {} : { press: heard(press) }),
    ...(hover === undefined ? {} : { hover: heard(hover) }),
  };
}
export const componentIn = (
  component: Component | undefined,
): Record<string, string | undefined> => ({
  meguriComponent: component === undefined ? undefined : '1',
  meguriName: component === undefined || component.name === '' ? undefined : said(component.name),
  meguriSet: said(component?.set),
  meguriKind: said(component?.kind),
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

export function linksOf(find: Find): Pick<Thing, 'copyOf' | 'role' | 'told'> {
  const [id = '', role = ''] = [find('meguriCopyOf'), find('meguriRole')];
  const [text, key] = [find('meguriSource'), find('meguriSourceKey')];
  return {
    ...(id === '' ? {} : { copyOf: heard(id) }),
    ...(role === '' ? {} : { role: heard(role) }),
    ...(text === undefined && key === undefined
      ? {}
      : {
          told: {
            text: text === undefined ? undefined : heard(text),
            key: key === undefined ? undefined : heard(key),
          },
        }),
  };
}
export const linksIn = ({
  copyOf,
  role,
  told,
}: Pick<Thing, 'copyOf' | 'role' | 'told'>): Record<string, string | undefined> => ({
  meguriCopyOf: said(copyOf),
  meguriRole: said(role),
  meguriSource: said(told?.text),
  meguriSourceKey: said(told?.key),
});
