/** Components and their copies in a file. In a style they are words of our own, which diagrams.net keeps. */
import type { Component } from '../component';
import type { Find } from './find';
import { partsOf, string, type Read } from './values';

export const readComponent: Read<Component> = (value, at) => ({
  name: partsOf(value, at).get('name', string, ''),
});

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
  return { name: heard(find('meguriName') ?? '') };
}
export const componentIn = (
  component: Component | undefined,
): Record<string, string | undefined> => ({
  meguriComponent: component === undefined ? undefined : '1',
  meguriName: component === undefined || component.name === '' ? undefined : said(component.name),
});

export function copyOf(find: Find): { copyOf?: string } {
  const id = find('meguriCopyOf');
  return id === undefined || id === '' ? {} : { copyOf: heard(id) };
}
export const copyIn = (id: string | undefined): Record<string, string | undefined> => ({
  meguriCopyOf: said(id),
});
