/** A schema of Drizzle as one of the languages that tables can be told in. */
import { saysAll } from '../written/sqlCheck';
import type { Speech } from '../written/sqlSpeech';
import type { Wanted } from '../written/sqlWanted';
import { contextOf, type Match } from './context';
import { mendedSchema } from './mend';
import { noteBack } from './notes';
import { parsed, readDrizzle } from './read';
import { dialectOfDrizzle } from './text';

function isWhole(text: string, wanted: Wanted): boolean {
  const file = parsed(text);
  const matches = new Map(
    file.tables.flatMap(({ key, table }): [string, Match][] => {
      const want = wanted.tables.find(({ name }) => name === table.name);
      return want === undefined ? [] : [[key, { want, renames: new Map(), gone: [] }]];
    }),
  );
  const { wordsOf } = contextOf(file, wanted.dialect, wanted, matches, new Set());
  return saysAll(text, wanted, {
    read: readDrizzle,
    words: (column, table) => wordsOf(table, column),
    noteOf: noteBack,
  });
}

export const drizzleSpeech: Speech = {
  read: readDrizzle,
  dialectOf: (text) => dialectOfDrizzle(text) ?? 'postgres',
  // The schema that is there anyway has no name in Drizzle
  nameOf: (name, dialect) => (dialect === 'postgres' ? name.replace(/^public\.(?=.)/u, '') : name),
  isWhole,
  mended(text, wanted) {
    const next = mendedSchema(text, wanted.dialect, wanted, false);
    return wanted.tables.length === 0 || isWhole(next, wanted)
      ? next
      : mendedSchema(text, wanted.dialect, wanted, true);
  },
};
