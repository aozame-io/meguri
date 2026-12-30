/** The tables of a database that are drawn on a page, and what they refer to. */
import { datumOf } from '../about';
import type { ThingId } from '../brands';
import { isDesigned } from '../designs/known';
import { plain, type Diagram, type Line, type Page, type Shape, type Thing } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { columnOf, noteOf, ON_DELETE, ON_UPDATE, type ColumnKey, type ColumnText } from './row';

export type Column = ColumnText & { readonly id: ThingId };
export type DataTable = {
  readonly id: ThingId;
  readonly name: string;
  readonly note?: string | undefined;
  readonly columns: readonly Column[];
};
/** A foreign key: columns of a table that hold those of another one, or of the same. */
export type Reference = {
  /** The line that stands for it. */
  readonly id: ThingId;
  readonly from: ThingId;
  readonly to: ThingId;
  /** The ids of the columns, and of those that they refer to, in the same order. Empty where they cannot be told. */
  readonly columns: readonly ThingId[];
  readonly targets: readonly ThingId[];
  readonly onDelete?: string | undefined;
  readonly onUpdate?: string | undefined;
};
export type Database = {
  readonly tables: readonly DataTable[];
  readonly references: readonly Reference[];
  /** Lines on which each side can have many of the other: that takes a table in between. */
  readonly crowds: readonly ThingId[];
};

const labelOf = (thing: Thing): string =>
  plain(thing.text)
    .replaceAll(/\s*\n\s*/gu, ' ')
    .trim();
/** How far a row may be off the sides of its table. */
const NEAR = 1;
/** From above to below. */
const inOrder = (all: readonly Shape[]): Shape[] => all.toSorted((a, b) => a.box.y - b.box.y);
/** The rows below the title of a table, or nothing where the shape is no table of a database. `isTable` says
 * that it is one, whatever its rows look like; so does what somebody said that it stands for. */
export function rowsOf(
  family: Family,
  shape: Shape,
  isTable = shape.means?.as === 'table',
): readonly Shape[] | undefined {
  if (shape.shape !== 'swimlane' || isDesigned(shape)) return undefined;
  const inner = (family.within.get(shape.id) ?? []).filter((one) => one.kind === 'shape');
  const isRow = ({ shape: form, box, placed, sizing }: Shape): boolean =>
    form === 'text' &&
    placed === undefined &&
    Math.abs(box.x) < NEAR &&
    // One that fills the table gets its width only when all is settled
    ((shape.stack !== undefined && sizing?.width === 'fill') ||
      Math.abs(box.width - shape.box.width) < NEAR);
  if (isTable) return inOrder(inner.filter(isRow));
  const says = inner.map(labelOf);
  // The members of a class have signs before them or are called, and a list has neither types nor keys
  const isColumns =
    inner.every(isRow) &&
    !says.some((text) => /^[-+#~*]|^[^:=]*\(.*\)\s*(?::|$)/u.test(text)) &&
    says.some((text) => {
      const { keys, type } = columnOf(text);
      return keys.length > 0 || type !== '';
    });
  return isColumns ? inOrder(inner) : undefined;
}
function tableOf(family: Family, shape: Shape, isTable: true | undefined): DataTable[] {
  const rows = rowsOf(family, shape, isTable);
  if (rows === undefined) return [];
  const { rest, note } = noteOf(labelOf(shape));
  const columns = rows
    .filter((row) => labelOf(row) !== '')
    .map((row) => Object.assign(columnOf(labelOf(row)), { id: row.id }));
  return [{ id: shape.id, name: rest, note, columns }];
}

export const has = ({ keys }: ColumnText, key: ColumnKey): boolean => keys.includes(key);
export const mainKeyOf = ({ columns }: DataTable): Column[] =>
  columns.filter((column) => has(column, 'PK'));

/** `orders` holds more than one `order`. */
export const singular = (name: string): string =>
  name
    .replace(/(?<=[^aeiou])ies$/iu, 'y')
    .replace(/(?<=ss|sh|ch|x)es$/iu, '')
    .replace(/(?<![su])s$/iu, '');
const folded = (name: string): string => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '');
const bareOf = ({ name }: DataTable): string => name.split('.').at(-1) ?? name;
/** What a column is called that refers to another table: `order_id`. */
export function namesFor(parent: DataTable, target: Column): readonly string[] {
  const whole = bareOf(parent);
  const one = singular(whole);
  const long = `${one}_${target.name}`;
  return folded(target.name).startsWith(folded(one))
    ? [target.name, long]
    : [long, `${whole}_${target.name}`, target.name];
}

const MANY = new Set(['ERmany', 'ERoneToMany', 'ERzeroToMany']);
const ONE = new Set(['ERone', 'ERmandOne', 'ERzeroToOne']);

type Side = { readonly table: DataTable; readonly column: Column | undefined };
/** Which end refers to the other: the side with many, or else the one with the foreign key. */
function turnedOf({ start, end }: Line, from: Side, to: Side): readonly [Side, Side] | undefined {
  const [a, b] = [start.head, end.head];
  if (MANY.has(a) && !MANY.has(b)) return [from, to];
  if (MANY.has(b) && !MANY.has(a)) return [to, from];
  const holds = ({ column }: Side): boolean => column !== undefined && has(column, 'FK');
  if (holds(from) !== holds(to)) return holds(from) ? [from, to] : [to, from];
  if (!ONE.has(a) && !ONE.has(b)) return undefined;
  const names = (child: Side, parent: Side): boolean =>
    mainKeyOf(parent.table).some((key) =>
      child.table.columns.some(
        (column) =>
          has(column, 'FK') &&
          namesFor(parent.table, key).some((name) => folded(name) === folded(column.name)),
      ),
    );
  // One to one: as they are read, the second belongs to the first
  return names(from, to) && !names(to, from) ? [from, to] : [to, from];
}

type Loose = Omit<Reference, 'columns' | 'targets'> & {
  readonly child: Side;
  readonly parent: Side;
};
/** The columns of a reference: those that the line goes between, or those whose names say so. */
function joined({ child, parent, ...rest }: Loose, taken: Set<string>): Reference {
  const none = { ...rest, columns: [], targets: [] };
  const targets = parent.column === undefined ? mainKeyOf(parent.table) : [parent.column];
  if (targets.length === 0) return none;
  if (targets.length === 1 && child.column !== undefined) {
    taken.add(child.column.id);
    return { ...rest, columns: [child.column.id], targets: targets.map(({ id }) => id) };
  }
  const free = child.table.columns.filter((one) => has(one, 'FK') && !taken.has(one.id));
  const named = targets.map((target) => {
    const names = namesFor(parent.table, target).map(folded);
    return names
      .map((name) => free.find((one) => folded(one.name) === name))
      .find((one) => one !== undefined);
  });
  const found = named.every((one) => one !== undefined)
    ? named
    : free.length === targets.length
      ? free
      : [];
  if (found.length === 0 || new Set(found).size < targets.length) return none;
  const columns = found.map(({ id }) => id);
  columns.forEach((id) => {
    taken.add(id);
  });
  return { ...rest, columns, targets: targets.map(({ id }) => id) };
}

/** `known` are the ids of shapes that are tables for sure. */
export function databaseIn(
  page: Pick<Page, 'things'>,
  known: ReadonlySet<string> = new Set(),
): Database {
  const family = familyOf(page.things);
  const seen = page.things.filter((thing) => !thing.hidden);
  const tables = seen.flatMap((thing) =>
    thing.kind === 'shape' ? tableOf(family, thing, known.has(thing.id) || undefined) : [],
  );
  // On most pages there is none, and then no line refers to anything
  if (tables.length === 0) return { tables, references: [], crowds: [] };
  const byId = new Map(tables.map((table) => [table.id, table]));
  const sideOf = (id: string | undefined): Side | undefined => {
    const thing = family.byId.get(id ?? '');
    if (thing === undefined) return undefined;
    const table = [thing, ...around(family, thing)]
      .map((one) => byId.get(one.id))
      .find((one) => one !== undefined);
    return table && { table, column: table.columns.find((one) => one.id === thing.id) };
  };
  const crowds: ThingId[] = [];
  const loose = seen.flatMap((thing): Loose[] => {
    if (thing.kind !== 'line') return [];
    const [from, to] = [sideOf(thing.from.thing), sideOf(thing.to.thing)];
    if (from === undefined || to === undefined) return [];
    if (MANY.has(thing.start.head) && MANY.has(thing.end.head)) {
      crowds.push(thing.id);
      return [];
    }
    const turned = turnedOf(thing, from, to);
    if (turned === undefined) return [];
    const [child, parent] = turned;
    const onDelete = datumOf(thing, ON_DELETE);
    const onUpdate = datumOf(thing, ON_UPDATE);
    const [from_, to_] = [child.table.id, parent.table.id];
    return [{ id: thing.id, from: from_, to: to_, onDelete, onUpdate, child, parent }];
  });
  // Those that say their column come first, so that the others do not take it
  const taken = new Set<string>();
  const found = new Map(
    loose
      .toSorted(
        (a, b) => Number(b.child.column !== undefined) - Number(a.child.column !== undefined),
      )
      .map((one) => [one.id, joined(one, taken)]),
  );
  return { tables, references: loose.flatMap(({ id }) => found.get(id) ?? []), crowds };
}
/** The tables that are drawn on a page and what they refer to, as data. Which page is counted from 0. */
export function databaseOf(diagram: Diagram, page = 0): Database {
  const found = diagram.pages[page];
  if (found === undefined) throw new RangeError('the drawing has no such page');
  return databaseIn(found);
}
