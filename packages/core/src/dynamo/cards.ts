/** The cards of a design for DynamoDB as they stand on a page. */
import { plain, type Page, type Shape, type Thing } from '../model';
import { designOf, type Card, type CardKind, type Design } from './design';

export const MEANT = { table: 'dynamoTable', item: 'dynamoItem', reads: 'dynamoReads' } as const;
const KINDS = ['table', 'item', 'reads'] as const satisfies readonly CardKind[];

/** On one line, as a text has it. */
const saidIn = (thing: Thing): string => plain(thing.text).replaceAll(/\s+/gu, ' ').trim();
/** Those that are seen, in the order of the page, with their rows from above to below. */
export function cardsIn({ things }: Pick<Page, 'things'>): Card[] {
  const rows = new Map<string, Shape[]>();
  things.forEach((thing) => {
    if (thing.kind !== 'shape' || thing.shape !== 'text' || thing.parent === undefined) return;
    if (thing.placed === undefined && !thing.hidden)
      rows.set(thing.parent, [...(rows.get(thing.parent) ?? []), thing]);
  });
  return things.flatMap((thing): Card[] => {
    const kind = KINDS.find((one) => MEANT[one] === thing.means?.as);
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

const known = new WeakMap<Page['things'], Design>();
export function designIn(page: Pick<Page, 'things'>): Design {
  const found = known.get(page.things) ?? designOf(cardsIn(page));
  known.set(page.things, found);
  return found;
}
