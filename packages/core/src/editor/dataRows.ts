/** The rows of a table of a database, one for each column. */
import { NO_THING, type ThingId } from '../brands';
import { rowOfColumn, type ColumnKey, type ColumnText } from '../database/row';
import {
  has,
  mainKeyOf,
  rowsOf,
  type Column,
  type Database,
  type DataTable,
} from '../database/tables';
import { broken, type Measure } from '../draw/text';
import { isDynamo } from '../dynamo/known';
import { newShape } from '../file/fresh';
import { arrowOf } from '../looks';
import { NO_ARROW, richOf, type Page, type Shape, type Thing } from '../model';
import { familyOf, type Family } from '../shapes/place';
import { ROW } from '../written/sizes';
import { patched, removed } from './edits';

/** Left and right of the text in a row. */
const INSET = 6;
/** What a table is wider than its longest row, so that no row is broken. */
const BESIDE = 20;
/** The signs at the ends of the lines of a database, as large as those that a text makes. */
const SIGN = 12;
export const signOf = (key: string) => ({ ...arrowOf(key, NO_ARROW), size: SIGN });

/** A row of a table, in its place once the table is put in order. */
export function newRow(table: ThingId, text: string, width: number, y = 0): Shape {
  const row = newShape('text', table, { x: 0, y, width, height: ROW });
  const inset = { ...row.textLook.inset, left: INSET };
  return {
    ...row,
    text: richOf(text),
    textLook: { ...row.textLook, align: 'left', inset },
    sizing: { width: 'fill' },
  };
}

/** Where a new column goes, or one that is moved. */
type Order = (rows: readonly Shape[]) => readonly Shape[];
const highIn = (rows: readonly Shape[]): number =>
  rows.reduce((sum, { box }) => sum + box.height, 0);
/** The page with other rows in the table, one below the other, and the table as much longer or shorter. */
export function withRows(page: Page, id: string, order: Order): Page {
  const family = familyOf(page.things);
  const table = family.byId.get(id);
  if (table?.kind !== 'shape') return page;
  const old = rowsOf(family, table) ?? [];
  const next = order(old);
  let y = old[0]?.box.y ?? table.params['startSize'] ?? ROW;
  const placed: Shape[] = [];
  next.forEach((row) => {
    placed.push({ ...row, box: { ...row.box, y } });
    y += row.box.height;
  });
  // One that goes by its rows finds its height itself: another one by hand would be for good
  const more = table.sizing?.height === 'content' ? 0 : highIn(next) - highIn(old);
  const resized = { ...table, box: { ...table.box, height: table.box.height + more } };
  const whole = [resized, ...placed];
  const known = new Set([...old, ...next].map((row) => row.id));
  const gone = old.filter((row) => !next.some((one) => one.id === row.id)).map((row) => row.id);
  // The lines at a column go with it
  const things = removed(page, gone).things.flatMap((thing) => {
    if (thing.id === id) return whole;
    return known.has(thing.id) ? [] : [thing];
  });
  return { ...page, things };
}

const ONE = new Set(['ERone', 'ERmandOne', 'ERzeroToOne']);
const MANY = new Set(['ERmany', 'ERoneToMany', 'ERzeroToMany']);
/** The sign of the side with the column: many rows can say the same there, or only one. */
export function signOfChild(column: Column, child: DataTable, now = ''): string {
  const isPart = mainKeyOf(child).some(({ id }) => id !== column.id);
  const isAlone = has(column, 'UK') || (has(column, 'PK') && !isPart);
  if (isAlone) return ONE.has(now) ? now : 'ERzeroToOne';
  return MANY.has(now) ? now : 'ERzeroToMany';
}
/** The signs of the line go by the column: whether a row can do without the other, and how many can say the same. */
export function withSign(page: Page, database: Database, column: Column): Page {
  const isNeeded = has(column, 'NN') || has(column, 'PK');
  const lines = database.references.filter(({ columns }) => columns.includes(column.id));
  return patched(
    page,
    lines.map(({ id }) => id),
    (thing) => {
      const of = lines.find(({ id }) => id === thing.id);
      if (thing.kind !== 'line' || of === undefined) return thing;
      const parents = new Set([of.to, ...of.targets]);
      const [side, other] = parents.has(thing.from.thing ?? NO_THING)
        ? (['start', 'end'] as const)
        : (['end', 'start'] as const);
      const child = database.tables.find(({ id }) => id === of.from);
      const [parent, many] = [thing[side], thing[other]];
      const isKnown = parent.head === 'ERmandOne' || parent.head === 'ERzeroToOne';
      const sign = child && signOfChild(column, child, many.head);
      return {
        ...thing,
        [side]: isKnown
          ? { ...signOf(isNeeded ? 'ERmandOne' : 'ERzeroToOne'), size: parent.size }
          : parent,
        [other]:
          sign === undefined || sign === many.head ? many : { ...signOf(sign), size: many.size },
      };
    },
  );
}

/** Without the signs that end it in the row. */
const cleaned = ({ name, type, ...rest }: ColumnText): ColumnText => ({
  ...rest,
  name: name.replaceAll(/[:=]/gu, ''),
  type: type.replaceAll('=', ''),
});
/** A name that no other column or table has. */
export function freeName(
  name: string,
  columns: readonly { readonly name: string }[],
  count = 1,
): string {
  const own = count === 1 ? name : `${name}_${String(count)}`;
  return columns.some((one) => one.name === own) ? freeName(name, columns, count + 1) : own;
}

/** The page with a column as it is now. */
export const written = (page: Page, id: string, column: ColumnText): Page =>
  patched(page, [id], (thing) => ({ ...thing, text: richOf(rowOfColumn(cleaned(column))) }));

/** As wide as its widest row has to be, and at least so wide. */
function wideFor(page: Page, family: Family, id: string, measure: Measure, least: number): Page {
  const table = family.byId.get(id);
  if (table?.kind !== 'shape') return page;
  // Rows that fill it may not have its width yet, so they are not told by that
  const rows = (family.within.get(id) ?? []).filter((one) => one.kind === 'shape');
  const needs = [table, ...rows].flatMap(({ text, textLook }) =>
    broken(text, textLook, measure).map((line) => line.width + BESIDE),
  );
  const width = Math.max(least, Math.ceil(Math.max(0, ...needs) / 10) * 10);
  // Those that fill the table get wider with it
  const others = rows.filter((row) => table.stack === undefined || row.sizing?.width !== 'fill');
  return width === table.box.width
    ? page
    : patched(page, [id, ...others.map((row) => row.id)], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, width } } : thing,
      );
}
/** The same, and never less wide than it was. */
export function widened(page: Page, id: string, measure: Measure): Page {
  const family = familyOf(page.things);
  const table = family.byId.get(id);
  return table?.kind === 'shape' ? wideFor(page, family, id, measure, table.box.width) : page;
}
/** A table with hardly any text in it still has to be hit, and to have room for its signs. */
const LEAST = 120;
/** The page with each table as wide as its texts, as far as these are not those of before. The cards of a design for DynamoDB
 * always are, and `areAll` is for a drawing of nothing but tables. */
export function fittedTables(before: Page, after: Page, measure: Measure, areAll: boolean): Page {
  const isFor = (thing: Thing): boolean => areAll || isDynamo(thing);
  if (before.things === after.things || !after.things.some(isFor)) return after;
  const old = new Map(before.things.map((thing) => [thing.id, thing]));
  const others = after.things.filter((thing) => {
    const was = old.get(thing.id);
    old.delete(thing.id);
    return thing.kind === 'shape' && thing.text !== was?.text;
  });
  const touched = new Set([...others, ...old.values()].flatMap(({ id, parent }) => [id, parent]));
  if (touched.size === 0) return after;
  const family = familyOf(after.things);
  return after.things
    .filter(
      (thing) =>
        'shape' in thing && thing.shape === 'swimlane' && touched.has(thing.id) && isFor(thing),
    )
    .reduce((page, { id }) => wideFor(page, family, id, measure, LEAST), after);
}
const RANKS = ['PK', 'FK', 'UK', 'NN', 'IX'];
const byRank = (a: ColumnKey, b: ColumnKey): number =>
  RANKS.indexOf(a.slice(0, 2)) - RANKS.indexOf(b.slice(0, 2));
/** A column with one key more, or less. */
export const withKey = ({ keys, ...rest }: Column, key: ColumnKey, on: boolean): Column => ({
  ...rest,
  keys: on
    ? [...keys.filter((one) => one !== key), key].toSorted(byRank)
    : keys.filter((one) => one !== key),
});
