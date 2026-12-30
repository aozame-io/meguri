/** The columns of a table of Drizzle, `{ id: integer('id') }`, in the order that the drawing has them in. */
import type { Swap } from '../written/sqlScript';
import type { WantedColumn } from '../written/sqlWanted';
import type { Context, Place } from './context';
import { mendedColumn, newColumn } from './mendColumn';
import { resultOf, type Entry } from './nodes';
import { noteBack, withNote } from './notes';
import type { TablePlan } from './plan';
import { keyed } from './spelling';
import { gapIn, listOf, newUnit, textOfList, withGap, withUnits, type Unit } from './units';
import { entriesOf, valueOf } from './values';

/** One column, or what is none, where it stands or where it is put in from: `...times`. */
type Row = { readonly unit: Unit; readonly key?: string | undefined; readonly isMoved: boolean };

const noted = (unit: Unit, entry: Entry, note: string): Unit => {
  const from = entry.start - unit.gap.length;
  const { noteAt } = entry;
  const at = noteAt &&
    noteAt.start >= from && { start: noteAt.start - from, end: noteAt.end - from };
  return { ...unit, gap: withNote(unit.gap, at === false ? undefined : at, note) };
};

export function mendedRecord(context: Context, place: Place, plan: TablePlan): Swap[] {
  const { file } = context;
  const { text, names } = file;
  const { read, want, keys, lost } = place;
  const arg = read.plan.columns;
  const record = valueOf(names, resultOf(arg));
  if (arg === undefined || record?.kind !== 'record') return [];
  const list = listOf(text, record, record.entries);
  const wantedOf = new Map(want.columns.map((one) => [keys.get(one.name) ?? '', one]));
  const wayOf = (column: WantedColumn) => ({
    place,
    column,
    steps: plan.steps,
    main: plan.main,
    isMainBelow: plan.isMainBelow,
    isUnique: plan.unique.some((one) => one.length === 1 && one[0] === column.name),
    references: plan.references.filter(
      ({ columns }) => columns.length === 1 && columns[0] === column.name,
    ),
  });
  const order = [...wantedOf.keys()];
  /** What stands for a column now, or nothing where that is what stood there. */
  const mendedEntry = (
    entry: Entry,
    column: WantedColumn,
  ): { raw: string; isNoted: boolean } | undefined => {
    const old = read.columns.get(entry.key) ?? '';
    const chain = valueOf(names, entry.value);
    if (chain === undefined) return undefined;
    const before = text.slice(chain.start, chain.end);
    const said = mendedColumn(context, chain, old, wayOf(column));
    const isNoted = noteBack(column.note) !== (column.was?.note ?? '');
    if (said === before && !isNoted) return undefined;
    const { start, end, value } = entry;
    const whole = text.slice(start, end);
    if (said === before) return { raw: whole, isNoted };
    // A name alone says both what it is called and what it is
    const front = start === value.start ? `${keyed(entry.key)}: ` : text.slice(start, value.start);
    return { raw: front + said + text.slice(value.end, end), isNoted };
  };
  // The last one with a name is the one that counts
  const live = new Set(entriesOf(names, record));
  const [indent, isChanged] = [gapIn(list), new Set<Entry>()];
  const rowsOf = (entry: Entry, unit: Unit, isDirect: boolean): Row[] => {
    const { key } = entry;
    if (lost.has(key)) {
      isChanged.add(entry);
      return [];
    }
    const column = live.has(entry) ? wantedOf.get(key) : undefined;
    if (column === undefined) return [{ unit, isMoved: false }];
    const next = mendedEntry(entry, column);
    if (next === undefined) return [{ unit, key, isMoved: !isDirect }];
    isChanged.add(entry);
    const own = { ...unit, raw: next.raw };
    return [{ unit: next.isNoted ? noted(own, entry, column.note) : own, key, isMoved: !isDirect }];
  };
  const wantedIn = (some: readonly (string | undefined)[]): string[] =>
    some.flatMap((key) => (key !== undefined && wantedOf.has(key) ? [key] : []));
  const isOrdered = ((): boolean => {
    const now = order.filter((key) => read.columns.has(key));
    const old = wantedIn([...read.columns.keys()]).filter((key) => !lost.has(key));
    return JSON.stringify(now) === JSON.stringify(old);
  })();
  const rows = record.entries.flatMap((entry, i): Row[] => {
    const unit = list.units[i];
    if (unit === undefined) return [];
    if (entry.key !== '...') return rowsOf(entry, unit, true);
    const inside = entriesOf(names, entry.value);
    const before = isChanged.size;
    const own = inside.flatMap((one) => {
      const from = one.noteAt?.start ?? one.start;
      const start = `${indent}${text.slice(from, one.start)}`;
      return rowsOf(
        one,
        { ...unit, gap: start, raw: text.slice(one.start, one.end), pre: '', remark: '' },
        false,
      );
    });
    // As long as all of them are as they are written there, they stay there
    const places = own.flatMap(({ key }) => (key === undefined ? [] : [order.indexOf(key)]));
    const isTogether = places.every((at, n) => n === 0 || at === (places[n - 1] ?? 0) + 1);
    const isWhole = isChanged.size === before && isOrdered && isTogether;
    return isWhole || inside.length === 0 ? [{ unit, key: own.at(-1)?.key, isMoved: false }] : own;
  });
  const added = want.columns.filter(({ name }) => !read.columns.has(keys.get(name) ?? ''));
  const freshOf = (column: WantedColumn): Unit => {
    const key = keyed(keys.get(column.name) ?? '');
    const unit = newUnit(list, `${key}: ${newColumn(context, wayOf(column))}`);
    return column.note === '' ? unit : { ...unit, gap: withNote(unit.gap, undefined, column.note) };
  };
  if (isChanged.size === 0 && added.length === 0 && isOrdered) return [];
  const units = placed(rows, {
    order,
    fresh: new Map(added.map((one) => [keys.get(one.name) ?? '', freshOf(one)])),
    isOrdered,
    indent,
  });
  const next = textOfList(withUnits(list, units));
  // What stands elsewhere can be of other tables as well
  const isHere = record.start >= arg.start && record.end <= arg.end;
  const at = isHere ? record : arg;
  return [{ start: at.start, end: at.end, text: next }];
}

type Placing = {
  readonly order: readonly string[];
  readonly fresh: ReadonlyMap<string, Unit>;
  readonly isOrdered: boolean;
  readonly indent: string;
};
/** The rows in their order, each with what stands behind it that is no column, and the new ones between them. */
function placed(rows: readonly Row[], { order, fresh, isOrdered, indent }: Placing): Unit[] {
  const first = rows.findIndex(({ key }) => key !== undefined);
  const start = rows.slice(0, first === -1 ? rows.length : first).map(({ unit }) => unit);
  const behind = new Map<string, Unit[]>();
  let last = '';
  rows.slice(start.length).forEach(({ key, unit }) => {
    last = key ?? last;
    behind.set(last, [...(behind.get(last) ?? []), unit]);
  });
  const keys = isOrdered ? [...behind.keys()] : order.filter((key) => behind.has(key));
  const groups = keys.map((key) => behind.get(key) ?? []);
  const out: Unit[][] = [];
  const isOut = new Set<string>();
  const put = (key: string): void => {
    const unit = fresh.get(key);
    if (unit !== undefined && !isOut.has(key)) out.push([unit]);
    isOut.add(key);
  };
  const newBefore = (key: string): readonly string[] => {
    const at = order.indexOf(key);
    return at === -1 ? [] : order.slice(0, at);
  };
  keys.forEach((key, i) => {
    newBefore(key).forEach(put);
    out.push(groups[i] ?? []);
  });
  order.forEach(put);
  const all = [...start, ...out.flat()];
  const top = rows[0]?.unit;
  return all.map((unit, i) => {
    if (top === undefined || unit.gap.trim() !== '') return unit;
    if (i === 0) return top.gap.trim() === '' ? withGap(unit, top.gap) : unit;
    return unit === top ? withGap(unit, indent) : unit;
  });
}
