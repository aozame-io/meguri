/** What the lists beside the drawing call a thing. */
import type { Thing } from '@meguri-dev/core';

import { plain } from '../../core/src/model';
import type { Listed } from './look';
import type { Words } from './words';

export const textOf = (thing: Thing): string =>
  thing.name ?? plain(thing.text).replaceAll(/\s+/gu, ' ').trim();

/** Its text. A line without one is called by what it joins. */
export function nameOf(thing: Thing, { pages }: Listed, words: Words): string {
  const own = textOf(thing);
  if (own !== '' || thing.kind !== 'line') return own === '' ? words.things[thing.kind] : own;
  const all = pages.flatMap(({ things }) => things);
  const [from, to] = [thing.from.thing, thing.to.thing].map((id) => {
    const end = id === undefined ? undefined : all.find((one) => one.id === id);
    return end === undefined ? '' : textOf(end);
  });
  return from === undefined || to === undefined || from === '' || to === ''
    ? words.things.line
    : `${from} → ${to}`;
}
