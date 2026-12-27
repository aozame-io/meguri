/** Numbers out of the rows of a table: how many, how much, and by what. */
import type { Chart, ChartKind, StepData } from 'meguri/preact';

import type { Row } from './store';
import { valueOf, type Field, type Library, type Table } from './tables';
import { say } from './words';

export const WAYS = ['count', 'sum', 'average'] as const;
type Way = (typeof WAYS)[number];
const isWay = (text: string | undefined): text is Way => WAYS.some((way) => way === text);
export const LOOKS = ['column', 'bar', 'line', 'pie'] as const satisfies readonly ChartKind[];

/** What a part asks of a table. What is not chosen yet, or gone, is missing. */
export type Asked = {
  readonly table: Table | undefined;
  readonly way: Way;
  /** The number that is added up. */
  readonly of: Field | undefined;
  /** What the rows are put together by. */
  readonly by: Field | undefined;
};
export function askedBy(data: StepData, tables: readonly Table[]): Asked {
  const table = tables.find(({ id }) => id === data['table']);
  const field = (id: string | undefined): Field | undefined =>
    table?.fields.find((one) => one.id === id);
  const { way } = data;
  return { table, way: isWay(way) ? way : 'count', of: field(data['of']), by: field(data['by']) };
}
export const numbersOf = ({ fields }: Table): Field[] =>
  fields.filter(({ asks, isNumbered }) => asks === 'number' && !isNumbered);
export const groupsOf = ({ fields }: Table): Field[] =>
  fields.filter(({ asks, isNumbered }) => asks !== 'long' && !isNumbered);

// Adding up cents leaves a rest far behind the point
const exact = (value: number): number => Math.round(value * 100) / 100;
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
export const totalOf = ({ table, way, of }: Asked, library: Library): number | undefined =>
  table === undefined ? undefined : numberFor(library.rowsOf(table.id), way, of);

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
export function chartOf(
  { table, way, of, by }: Asked,
  as: string | undefined,
  library: Library,
): Chart | undefined {
  if (table === undefined || by === undefined) return undefined;
  const rows = library.rowsOf(table.id);
  if (rows.length === 0) return undefined;
  const isTime = by.asks === 'date' || by.asks === 'time';
  const groups = Map.groupBy(rows, (row) => {
    const value = valueOf(row, by);
    return isTime ? value.slice(0, 7) : value;
  });
  const said = (key: string): string => (isTime && key !== '' ? key : library.says(by, key));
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
