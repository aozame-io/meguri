/** The cards of a design as they stand on a page. */
import { plain, type Page, type Shape, type Thing } from '../model';
import type { Card, Speech } from './speech';

/** On one line, as a text has it. */
const saidIn = (thing: Thing): string => plain(thing.text).replaceAll(/\s+/gu, ' ').trim();
function read(things: Page['things'], { meant }: Speech): Card[] {
  const rows = new Map<string, Shape[]>();
  things.forEach((thing) => {
    if (thing.kind !== 'shape' || thing.shape !== 'text' || thing.parent === undefined) return;
    if (thing.placed === undefined && !thing.hidden)
      rows.set(thing.parent, [...(rows.get(thing.parent) ?? []), thing]);
  });
  const kinds = new Map(Object.entries(meant).map(([kind, as]) => [as, kind]));
  return things.flatMap((thing): Card[] => {
    const kind = thing.means && kinds.get(thing.means.as);
    if (kind === undefined || thing.kind !== 'shape' || thing.hidden) return [];
    const own = (rows.get(thing.id) ?? []).toSorted((a, b) => a.box.y - b.box.y);
    return [
      {
        id: thing.id,
        kind,
        text: saidIn(thing),
        rows: own.map((row) => ({ id: row.id, text: saidIn(row) })),
      },
    ];
  });
}

const known = new WeakMap<Page['things'], Map<string, readonly Card[]>>();
/** Those that are seen, in the order of the page, with their rows from above to below. */
export function cardsIn({ things }: Pick<Page, 'things'>, speech: Speech): readonly Card[] {
  const all = known.get(things) ?? new Map<string, readonly Card[]>();
  const found = all.get(speech.name) ?? read(things, speech);
  known.set(things, all.set(speech.name, found));
  return found;
}
