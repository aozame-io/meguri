/** The cell of a file that a thing came from. */
import type { Kept, Thing } from '../model';
import { elementsOf, type XmlElement } from './xml';

const CARRIERS = new Set(['object', 'UserObject']);
/** The cell that an element of a page is or carries; nothing for what is no cell. */
export function keptOf(element: XmlElement): Kept | undefined {
  if (element.name === 'mxCell') return { cell: element, around: undefined };
  const cell = CARRIERS.has(element.name) ? elementsOf(element, 'mxCell').at(0) : undefined;
  return cell === undefined ? undefined : { cell, around: element };
}

/** Things that are just as their cells say. Nobody changes a thing, only makes another one: this holds as long as it is there. */
const known = new WeakSet<Thing>();
export function asRead(thing: Thing): Thing {
  known.add(thing);
  return thing;
}
/** Whether nothing was changed since it was read, so that its cell can be written as it was. */
export const isAsRead = (thing: Thing): boolean => known.has(thing);
