/** What a step of a flow writes besides what stands on the board: by the ids of the columns, a text or one of the words below. */
import type { StepData } from 'meguri/preact';

import type { Row } from './store';
import { nowHere, OPEN_ROW, valueOf, type Field, type Library, type Table } from './tables';

/** Who presses the button, the day of it, nothing at all, and what stands in another field. */
export const [PRESSER, TODAY, EMPTY, FIELD] = ['@me', '@today', '@empty', '@field:'] as const;
export type Sets = Readonly<Record<string, string>>;

export function setsIn({ sets = '' }: StepData): Sets {
  if (sets === '') return {};
  try {
    const read: unknown = JSON.parse(sets);
    return typeof read !== 'object' || read === null
      ? {}
      : Object.fromEntries(
          Object.entries(read).filter((one): one is [string, string] => typeof one[1] === 'string'),
        );
  } catch {
    // Somebody wrote it by hand
    return {};
  }
}
/** The data of a step with that. */
export const withSets = (sets: Sets): { readonly sets: string } => ({
  sets: JSON.stringify(sets),
});

/** What stands in one field when a button is pressed: on the board, or in the row that is open there. */
export type Said = {
  readonly title: string;
  readonly value: string;
  /** The value for the eye. */
  readonly text: string;
  /** The table that it is a row of. */
  readonly table: string | undefined;
  /** Somebody could fill it in. What is only shown does not change the row. */
  readonly isAsked: boolean;
};
export const saidOf = (all: readonly Said[], title: string): Said | undefined =>
  all.find((one) => one.title.trim() === title.trim());

/** A name as a column keeps it: one that chooses from a table has the key of the row that is called so. */
const named = (column: Field, name: string, library: Library): string =>
  column.asks === 'row'
    ? (library.choicesOf(column).find(({ title }) => title === name)?.value ?? '')
    : name;
/** What stands in a field, for a column that may be of another kind. */
export const fitted = (column: Field, said: Said, library: Library): string => {
  if (said.table === column.refers?.table) return said.value;
  return said.table === undefined && column.asks !== 'row'
    ? said.value
    : named(column, said.text, library);
};
type InTable = { readonly table: Table; readonly row: Row };
/** What a column has that refers to the open row. Nothing if it refers to another table. */
export function keyIn({ refers }: Field, open: InTable | undefined): string {
  const key = open?.table.fields.find(({ id }) => id === refers?.field);
  return open === undefined || key === undefined || refers?.table !== open.table.id
    ? ''
    : valueOf(open.row, key);
}
export function writtenFor(
  column: Field,
  set: string,
  {
    said,
    user,
    library,
    open,
  }: {
    said: readonly Said[];
    user: string | undefined;
    library: Library;
    open: InTable | undefined;
  },
): string {
  if (set === EMPTY) return '';
  if (set === PRESSER) return named(column, user ?? '', library);
  if (set === OPEN_ROW) return keyIn(column, open);
  if (set === TODAY) return nowHere().slice(0, column.asks === 'time' ? 16 : 10);
  if (!set.startsWith(FIELD)) return set;
  const found = saidOf(said, set.slice(FIELD.length));
  return found === undefined || found.value === '' ? '' : fitted(column, found, library);
}
