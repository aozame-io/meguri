/** Components and their copies in a file. In a style they are words of our own, which diagrams.net keeps. */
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

export function linksOf(find: Find): { copyOf?: string; role?: string } {
  const [id = '', role = ''] = [find('meguriCopyOf'), find('meguriRole')];
  return {
    ...(id === '' ? {} : { copyOf: heard(id) }),
    ...(role === '' ? {} : { role: heard(role) }),
  };
}
export const linksIn = ({
  copyOf,
  role,
}: Pick<Thing, 'copyOf' | 'role'>): Record<string, string | undefined> => ({
  meguriCopyOf: said(copyOf),
  meguriRole: said(role),
});
