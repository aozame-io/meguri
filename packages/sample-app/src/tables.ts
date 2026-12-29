/** The tables of the drawing as the app uses them: what each column asks for, and what its rows say. */
import { databaseOf, type DataColumn, type Diagram } from 'meguri/preact';

import { namesIn, NOBODY } from './organization';
import type { Member, Organization, People, Row, Rows, Values } from './store';
import { isOf, namesNear } from './user';
import { lang, NO, say, YES } from './words';

export type Asks = 'text' | 'long' | 'number' | 'date' | 'time' | 'yesNo' | 'row' | 'name';
export type Field = {
  /** That of the column, which stays when it is renamed. */
  readonly id: string;
  /** The description in the drawing, or else the name. */
  readonly title: string;
  readonly asks: Asks;
  readonly isWhole: boolean;
  readonly isRequired: boolean;
  /** No two rows have the same. */
  readonly isUnique: boolean;
  /** Other tables refer to a row by it. */
  readonly isKey: boolean;
  /** It has the number of the row, and nobody is asked for it. */
  readonly isNumbered: boolean;
  /** The column of another table that it has the value of. */
  readonly refers: { readonly table: string; readonly field: string } | undefined;
  /** The group of the organization that it is a name of. */
  readonly group?: string;
  /** What stands there to begin with. */
  readonly first: string;
};
export type Table = {
  readonly id: string;
  readonly title: string;
  readonly fields: readonly Field[];
};

const WHOLE = /^(?:tiny|small|medium|big)?(?:int|serial)|^integer/u;
const NUMBER = /^(?:numeric|decimal|real|double|float|money)/u;
function asksOf(type: string): Asks {
  const word = type.trim().toLowerCase();
  if (word.startsWith('bool') || word === 'tinyint(1)') return 'yesNo';
  if (WHOLE.test(word) || NUMBER.test(word)) return 'number';
  if (word === 'date') return 'date';
  if (/^(?:timestamp|datetime)/u.test(word)) return 'time';
  return /^(?:medium|long)?text/u.test(word) ? 'long' : 'text';
}

/** The day and the minute here, as the fields of a browser have them. */
export const nowHere = (): string => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
/** The value that a column has by itself, as far as it can be told without a database. */
function firstOf(asks: Asks, standard = ''): string {
  const said = /^'(?<text>(?:[^']|'')*)'/u.exec(standard)?.groups?.['text'];
  if (said !== undefined) return said.replaceAll("''", "'");
  if (asks === 'yesNo') return /^(?:true|1)$/iu.test(standard) ? 'true' : 'false';
  if (asks === 'date' || asks === 'time') {
    const isNow = /^(?:now\(\)|current_(?:date|timestamp))/iu.test(standard);
    return isNow ? nowHere().slice(0, asks === 'date' ? 10 : 16) : '';
  }
  return /^-?\d+(?:\.\d+)?$/u.test(standard) ? standard : '';
}

export function tablesOf(diagram: Diagram): Table[] {
  const { tables, references } = databaseOf(diagram);
  return tables.map(({ id: table, name, note, columns }): Table => {
    const main = columns.filter(({ keys }) => keys.includes('PK'));
    const fieldOf = (column: DataColumn): Field => {
      const { id, keys, type, standard } = column;
      const found = references.find((one) => one.columns.length === 1 && one.columns[0] === id);
      const target = found?.targets[0];
      const refers = found && target !== undefined ? { table: found.to, field: target } : undefined;
      const asks = refers === undefined ? asksOf(type) : 'row';
      const isAlone = main.length === 1 && main[0] === column;
      const isNumbered =
        isAlone && refers === undefined && (asks === 'number' || /^uuid/iu.test(type));
      return {
        id,
        title: column.note ?? column.name,
        asks,
        isWhole: WHOLE.test(type.toLowerCase()),
        isRequired: keys.includes('PK') || keys.includes('NN'),
        isUnique: isAlone || keys.includes('UK'),
        isKey: keys.includes('PK'),
        isNumbered,
        refers,
        first: firstOf(asks, standard),
      };
    };
    return { id: table, title: note ?? name, fields: columns.map(fieldOf) };
  });
}
/** What somebody has to fill in. */
export const askedOf = ({ fields }: Table): Field[] =>
  fields.filter(({ isNumbered }) => !isNumbered);
export const firstValues = (table: Table): Values =>
  Object.fromEntries(askedOf(table).map(({ id, first }) => [id, first]));

export const valueOf = (row: Row, { id, isNumbered }: Pick<Field, 'id' | 'isNumbered'>): string =>
  isNumbered ? row.id : (row.values[id] ?? '');

/** What a row is called where there is room for one thing: the first text in it, or else its number. */
export function nameOf(table: Table, row: Row): string {
  const texts = table.fields.filter(({ asks }) => asks === 'text' || asks === 'long');
  const said = texts.map((field) => valueOf(row, field)).find((text) => text.trim() !== '');
  return said ?? `#${row.id}`;
}
/** What one goes by to open a row: its number says less than what comes next. */
export const mainOf = (fields: readonly Field[]): Field | undefined =>
  fields.find(({ isNumbered }) => !isNumbered) ?? fields[0];
const EMPTY = '—';
/** Instead of a value: who uses the app, those in their unit, and the row that the board is opened on. No row has these. */
export const [ME, NEAR, OPEN_ROW] = ['@me', '@near', '@open'] as const;

/** What the titles of the people are called, also if they are in a table of their own. */
export function titlesIn(
  people: People | undefined,
  tables: readonly Table[],
  rows: Rows,
): ((value: string) => string) | undefined {
  const members = tables.find(({ id }) => id === people?.members.table);
  const refers = members?.fields.find(({ id }) => id === people?.members.title)?.refers;
  const titles = tables.find(({ id }) => id === refers?.table);
  const key = titles?.fields.find(({ id }) => id === refers?.field);
  if (titles === undefined || key === undefined) return undefined;
  const names = new Map(
    (rows[titles.id] ?? []).map((row) => [valueOf(row, key), nameOf(titles, row)]),
  );
  return (value) => names.get(value) ?? '';
}

const NO_VIEWS: readonly never[] = [];
/** The tables and their rows together, for what one says of another. */
export function library(
  tables: readonly Table[],
  rows: Rows,
  organization: Organization = NOBODY,
  user?: Member,
  views: readonly { readonly table: Table; readonly rows: readonly Row[] }[] = NO_VIEWS,
) {
  const seen = new Map(views.map((view) => [view.table.id, view.rows]));
  const rowsOf = (id: string): readonly Row[] => rows[id] ?? seen.get(id) ?? [];
  /** All that a board can show: the tables, and the views of them. */
  const sources = [...tables, ...views.map(({ table }) => table)];
  const near = namesNear(organization, user);
  const tableOf = (id: string): Table | undefined => sources.find((one) => one.id === id);
  /** The rows that a column can refer to, by the value that it would have. */
  const choicesOf = ({ refers, asks, group }: Field): { value: string; title: string }[] => {
    if (asks === 'name') return namesIn(organization, group);
    const table = tableOf(refers?.table ?? '');
    // A board names only the table
    const target =
      table?.fields.find(({ id }) => id === refers?.field) ??
      table?.fields.find(({ isKey }) => isKey) ??
      // The rows of the app itself go by their ids, which nobody has to see
      (seen.has(table?.id ?? '') ? { id: '', isNumbered: true } : undefined);
    if (table === undefined || target === undefined) return [];
    return rowsOf(table.id)
      .map((row) => ({ value: valueOf(row, target), title: nameOf(table, row) }))
      .filter(({ value }) => value !== '');
  };
  /** A value for the eye. */
  const says = (field: Field, value: string): string => {
    if (value === '') return EMPTY;
    if (field.asks === 'row')
      return (
        choicesOf(field).find((one) => one.value === value)?.title ??
        say('(deleted)', '（削除済み）')
      );
    if (field.asks === 'yesNo') return value === 'true' ? YES : NO;
    // It may have been filled in before the column became a number
    if (field.asks === 'number' && Number.isFinite(Number(value)))
      return Number(value).toLocaleString(lang);
    return field.asks === 'time' ? value.replace('T', ' ') : value;
  };
  /** Whether a value names what is asked for, which can go by who uses the app. */
  const isThat = (field: Field, value: string, asked: string): boolean => {
    if (asked === ME) return isOf(organization, user, says(field, value));
    return asked === NEAR ? near.has(says(field, value)) : value === asked;
  };
  /** What a row is called on its own page: also by what it refers to, if that comes first. */
  const calledOf = (table: Table, row: Row): string => {
    const main = mainOf(table.fields);
    const value = main === undefined ? '' : valueOf(row, main);
    return main?.asks === 'row' && value !== '' ? says(main, value) : nameOf(table, row);
  };
  /** The titles of the tables that have a row which refers to this one. */
  const holdersOf = (table: Table, row: Row): string[] =>
    tables
      .filter((other) =>
        other.fields.some((field) => {
          const target = table.fields.find(({ id }) => id === field.refers?.field);
          if (field.refers?.table !== table.id || target === undefined) return false;
          const value = valueOf(row, target);
          return (rows[other.id] ?? []).some(
            (one) => !(other === table && one.id === row.id) && valueOf(one, field) === value,
          );
        }),
      )
      .map(({ title }) => title);
  /** What is said before rows are taken away: who still refers to them. */
  const goneSays = (table: Table, gone: readonly Row[]): string => {
    const holders = [...new Set(gone.flatMap((row) => holdersOf(table, row)))];
    const last = say('It cannot be undone.', '元に戻せません。');
    if (holders.length === 0) return last;
    return say(
      `It is used in: ${holders.join(', ')}. There it will say “(deleted)”. ${last}`,
      `「${holders.join('」「')}」のデータで使われています。削除すると、そこには「（削除済み）」と出ます。${last}`,
    );
  };
  /** What cannot be kept, by the ids of the columns. `own` is the row that is changed. */
  const wrongIn = (table: Table, values: Values, own?: string): Values =>
    Object.fromEntries(
      askedOf(table).flatMap((field) => {
        const value = values[field.id] ?? '';
        if (value === '')
          return field.isRequired ? [[field.id, say('Fill this in.', '入力してください。')]] : [];
        const isKnown =
          field.asks !== 'row' || choicesOf(field).some((choice) => choice.value === value);
        if (!isKnown || (field.asks === 'number' && !Number.isFinite(Number(value))))
          return [[field.id, say('This does not fit here.', 'ここには入れられない値です。')]];
        const isTaken =
          field.isUnique &&
          (rows[table.id] ?? []).some((row) => row.id !== own && valueOf(row, field) === value);
        return isTaken
          ? [[field.id, say('Another row has the same.', '同じ値のデータがもうあります。')]]
          : [];
      }),
    );
  return {
    choicesOf,
    says,
    calledOf,
    isThat,
    goneSays,
    wrongIn,
    rowsOf,
    /** Not what is only put together out of others. */
    canChange: (id: string): boolean => tables.some((one) => one.id === id),
    sources,
  };
}
export type Library = ReturnType<typeof library>;
