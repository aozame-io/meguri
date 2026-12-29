/** Numbers out of the rows of a table: how many, how much, and by what. */
import type { Chart, ChartKind, StepData } from 'meguri/preact';

import type { Row } from './store';
import { ME, NEAR, OPEN_ROW, valueOf, type Field, type Library, type Table } from './tables';
import { lang, say } from './words';

export const WAYS = ['count', 'sum', 'average'] as const;
type Way = (typeof WAYS)[number];
const isWay = (text: string | undefined): text is Way => WAYS.some((way) => way === text);
export const LOOKS = ['column', 'bar', 'line', 'pie'] as const satisfies readonly ChartKind[];

/** What a part asks of a table. What is not chosen yet, or gone, is missing. */
export type Asked = {
  readonly table: Table | undefined;
  /** The ids of the rows that somebody has chosen. Left out, all of them. */
  readonly only: readonly string[] | undefined;
  readonly way: Way;
  /** The number that is added up. */
  readonly of: Field | undefined;
  /** What the rows are put together by. */
  readonly by: Field | undefined;
  /** Only the rows with that value, told as `groupIn` does. */
  readonly where: Field | undefined;
  readonly is: string;
  /** The same once more: both have to hold. */
  readonly also: Field | undefined;
  readonly alsoIs: string;
  /** What is seen of each row, and what they are sorted by. Without it the newest come first. */
  readonly shows: readonly Field[];
  readonly sort: Field | undefined;
  readonly isDown: boolean;
};
export const hiddenIn = (data: StepData): string[] => (data['hides'] ?? '').split(' ');
export function askedBy(data: StepData, tables: readonly Table[]): Asked {
  const table = tables.find(({ id }) => id === data['table']);
  const field = (id: string | undefined): Field | undefined =>
    table?.fields.find((one) => one.id === id);
  const { way } = data;
  const hidden = hiddenIn(data);
  return {
    table,
    only: data['only']?.split(' '),
    way: isWay(way) ? way : 'count',
    of: field(data['of']),
    by: field(data['by']),
    where: field(data['where']),
    is: data['is'] ?? '',
    also: field(data['also']),
    alsoIs: data['alsoIs'] ?? '',
    shows: table?.fields.filter(({ id }) => !hidden.includes(id)) ?? [],
    sort: field(data['sort']),
    isDown: data['down'] === 'true',
  };
}
/** The column by which a table refers to itself, so that its rows make a tree. */
export const upIn = ({ id, fields }: Table): Field | undefined =>
  fields.find(({ refers }) => refers?.table === id);
/** The other tables that refer to this one, each with the column that does. */
export const insidesOf = (
  { id }: Table,
  tables: readonly Table[],
): { readonly table: Table; readonly field: Field }[] =>
  tables
    .filter((table) => table.id !== id)
    .flatMap((table) =>
      table.fields.filter(({ refers }) => refers?.table === id).map((field) => ({ table, field })),
    );
export const numbersOf = ({ fields }: Table): Field[] =>
  fields.filter(({ asks, isNumbered }) => asks === 'number' && !isNumbered);
export const groupsOf = ({ fields }: Table): Field[] =>
  fields.filter(({ asks, isNumbered }) => asks !== 'long' && !isNumbered);

// Adding up cents leaves a rest far behind the point
const exact = (value: number): number => Math.round(value * 100) / 100;
const isTimed = ({ asks }: Field): boolean => asks === 'date' || asks === 'time';
/** What rows are put together by: the value, or the month of a day. */
const groupIn = (row: Row, field: Field): string =>
  isTimed(field) ? valueOf(row, field).slice(0, 7) : valueOf(row, field);
const nameOfGroup = (field: Field, key: string, library: Library): string =>
  isTimed(field) && key !== '' ? key : library.says(field, key);
export const rowsIn = (
  { table, only, where, is, also, alsoIs }: Asked,
  library: Library,
): readonly Row[] => {
  const picked = (rows: readonly Row[], field: Field | undefined, asked: string): readonly Row[] =>
    field === undefined
      ? rows
      : rows.filter((row) => library.isThat(field, groupIn(row, field), asked));
  const all = table === undefined ? [] : library.rowsOf(table.id);
  const rows = only === undefined ? all : all.filter(({ id }) => only.includes(id));
  return picked(picked(rows, where, is), also, alsoIs);
};
/** The values that rows can be picked by, and their names. */
export const groupsIn = (
  table: Table,
  field: Field,
  library: Library,
): (readonly [string, string])[] => [
  ...(['row', 'text', 'name'].includes(field.asks)
    ? ([
        [ME, say('Who uses the app', 'いま使っている人')],
        [NEAR, say('The unit of who uses it', 'いま使っている人の部署')],
      ] as const)
    : []),
  ...(field.asks === 'row'
    ? ([[OPEN_ROW, say('The row that is open on the board', 'ボードで開いているデータ')]] as const)
    : []),
  ...[...new Set(library.rowsOf(table.id).map((row) => groupIn(row, field)))]
    .toSorted()
    .map((key) => [key, nameOfGroup(field, key, library)] as const),
];
export function sortedBy(asked: Asked, library: Library): readonly Row[] {
  const { sort, isDown } = asked;
  const rows = rowsIn(asked, library);
  if (sort === undefined) return rows.toReversed();
  const compared = (a: Row, b: Row): number => {
    const [one, other] = [valueOf(a, sort), valueOf(b, sort)];
    // What is empty comes last either way
    if (one === '' || other === '') return Number(one === '') - Number(other === '');
    const order =
      sort.asks === 'number'
        ? Number(one) - Number(other)
        : library.says(sort, one).localeCompare(library.says(sort, other), lang);
    return isDown ? -order : order;
  };
  return rows.toSorted(compared);
}

/** Nothing where there is no number at all: that is not 0. */
function numberFor(rows: readonly Row[], way: Way, of: Field | undefined): number | undefined {
  if (way === 'count') return rows.length;
  const numbers = rows
    .map((row) => (of === undefined ? '' : valueOf(row, of)))
    .filter((text) => text.trim() !== '')
    .map(Number)
    .filter((one) => Number.isFinite(one));
  const sum = numbers.reduce((all, one) => all + one, 0);
  if (way === 'sum') return exact(sum);
  return numbers.length === 0 ? undefined : exact(sum / numbers.length);
}
export const totalOf = (asked: Asked, library: Library): number | undefined =>
  asked.table === undefined ? undefined : numberFor(rowsIn(asked, library), asked.way, asked.of);

/** So many months are drawn one by one, also those in which there was nothing. */
const MOST_MONTHS = 36;
const monthAt = (month: string): number =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
/** All months from the first to the last one: `2026-11`, `2026-12`. */
function monthsBetween(first: string, last: string): string[] {
  const count = monthAt(last) - monthAt(first) + 1;
  return count > MOST_MONTHS
    ? []
    : Array.from({ length: count }, (_, i) => {
        const month = monthAt(first) + i;
        return `${String(Math.floor(month / 12)).padStart(4, '0')}-${String((month % 12) + 1).padStart(2, '0')}`;
      });
}
/** More than that nobody can tell apart. The smaller ones are put together. */
const MOST_GROUPS = 8;

/** The chart of what is asked. Nothing while something is missing, or where there are no rows. */
export function chartOf(asked: Asked, as: string | undefined, library: Library): Chart | undefined {
  const { way, of, by } = asked;
  if (by === undefined) return undefined;
  const rows = rowsIn(asked, library);
  if (rows.length === 0) return undefined;
  const isTime = isTimed(by);
  const groups = Map.groupBy(rows, (row) => groupIn(row, by));
  const said = (key: string): string => nameOfGroup(by, key, library);
  const rowFor = (label: string, own: readonly Row[]) => ({
    label,
    values: [numberFor(own, way, of)],
  });
  const kind = LOOKS.find((look) => look === as) ?? 'column';
  const base = { as: kind, series: [nameOfWay(way, of)], numbers: true };
  if (isTime) {
    const known = [...groups.keys()].filter((key) => key !== '').toSorted();
    const all = monthsBetween(known[0] ?? '', known.at(-1) ?? '');
    const keys = known.length > 0 && all.length > 0 ? all : known;
    const without = groups.has('') ? [''] : [];
    return {
      ...base,
      rows: [...keys, ...without].map((key) => rowFor(said(key), groups.get(key) ?? [])),
    };
  }
  const sorted = [...groups].toSorted(
    ([, a], [, b]) => (numberFor(b, way, of) ?? 0) - (numberFor(a, way, of) ?? 0),
  );
  const isMuch = sorted.length > MOST_GROUPS;
  const shown = isMuch ? sorted.slice(0, MOST_GROUPS - 1) : sorted;
  const others = isMuch ? sorted.slice(MOST_GROUPS - 1).flatMap(([, own]) => own) : [];
  return {
    ...base,
    rows: [
      ...shown.map(([key, own]) => rowFor(said(key), own)),
      ...(isMuch ? [rowFor(say('Others', 'その他'), others)] : []),
    ],
  };
}
export function nameOfWay(way: Way, of?: Field): string {
  if (way === 'count') return say('How many', '件数');
  const title = of?.title ?? '';
  return way === 'sum'
    ? say(`Sum of ${title}`, `${title}の合計`)
    : say(`Average of ${title}`, `${title}の平均`);
}
/** The fields, to choose one of them. */
export const named = (fields: readonly Field[]) =>
  fields.map(({ id, title }) => [id, title] as const);
