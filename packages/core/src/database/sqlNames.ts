/** What PostgreSQL calls the keys that nobody gave a name: a statement that takes one away has to know. */
import type { ThingId } from '../brands';
import { has, type DataTable, type Reference } from './tables';
import { groupsIn, type wordsFor } from './writeSql';

/** So many bytes a name can have. */
const LONGEST = 63;
const sizeOf = (text: string): number => new TextEncoder().encode(text).length;
/** Its beginning in so many bytes, without half of a letter at the end. */
const cutTo = (text: string, size: number): string =>
  new TextDecoder().decode(new TextEncoder().encode(text).subarray(0, size), { stream: true });
/** What is too long is cut from the longer one, or from both alike. */
function nameFrom(table: string, columns: string, label: string): string {
  const room = LONGEST - sizeOf(label) - (columns === '' ? 1 : 2);
  // A name that is too long is cut as soon as it is given
  const [a, b] = [Math.min(LONGEST, sizeOf(table)), Math.min(LONGEST, sizeOf(columns))];
  const half = Math.floor(room / 2);
  const own = a + b <= room || a <= room - half ? a : Math.max(room - half, room - b);
  return [cutTo(table, own), cutTo(columns, Math.min(b, room - own)), label]
    .filter((part) => part !== '')
    .join('_');
}

/** Without the schema that it is in. */
export const bareOf = ({ name }: DataTable): string => name.split('.').at(-1) ?? name;

/** A primary key, a unique key or a foreign one, with all that makes it another one. */
export type Key = {
  readonly table: DataTable;
  readonly ids: readonly string[];
  readonly name: string;
  readonly text: string;
  readonly reference?: Reference;
  /** The same as long as nothing but names changes. */
  readonly same: string;
};
export function keysOf(words: ReturnType<typeof wordsFor>): Key[] {
  const { made, known, byId, columns, listed, foreign } = words;
  const called = (ids: readonly ThingId[]): string =>
    ids.map((id) => columns.get(id)?.name ?? '').join('_');
  const inTables = made.flatMap((table): (Omit<Key, 'name'> & { parts: [string, string] })[] => {
    const own = table.columns.filter(({ name }) => name !== '');
    const main = own.filter((one) => has(one, 'PK')).map(({ id }) => id);
    const groups = groupsIn(own, 'UK');
    // Those of one column stand at it, and so before the others
    const alone = groups.filter(({ key }) => key === 'UK');
    const unique = [...alone, ...groups.filter(({ key }) => key !== 'UK')]
      .map(({ ids }) => ids)
      // The primary key is unique already
      .filter((ids) => ids.join(' ') !== main.join(' '));
    return [
      ...(main.length === 0
        ? []
        : [
            {
              table,
              ids: main,
              parts: ['', 'pkey'] as [string, string],
              text: `PRIMARY KEY (${listed(main)})`,
              same: JSON.stringify(['PK', main]),
            },
          ]),
      ...unique.map((ids) => ({
        table,
        ids,
        parts: [called(ids), 'key'] as [string, string],
        text: `UNIQUE (${listed(ids)})`,
        same: JSON.stringify(['UK', ids]),
      })),
    ];
  });
  const between = known.flatMap((reference) => {
    const table = byId.get(reference.from);
    if (table === undefined || !made.includes(table)) return [];
    const { columns: ids, to, targets, onDelete = '', onUpdate = '' } = reference;
    return [
      {
        table,
        ids,
        reference,
        parts: [called(ids), 'fkey'] as [string, string],
        text: foreign(reference),
        same: JSON.stringify(['FK', ids, to, targets, onDelete, onUpdate].flat()),
      },
    ];
  });
  // Two of the same are one there
  const all = [...inTables, ...between].filter(
    ({ table, same }, i, every) =>
      every.findIndex((one) => one.table === table && one.same === same) === i,
  );
  const taken = new Set<string>();
  return all.map(({ parts: [middle, label], ...key }): Key => {
    const free = ['', ...Array.from({ length: taken.size }, (_, i) => String(i + 1))].map((more) =>
      nameFrom(bareOf(key.table), middle, `${label}${more}`),
    );
    const name = free.find((one) => !taken.has(one)) ?? '';
    taken.add(name);
    return Object.assign(key, { name });
  });
}
