/** The tables of a database, from the statements that make them (`CREATE TABLE`), and the keys between them. */
import { ON_DELETE, ON_UPDATE, rowOfColumn, withNote, type ColumnKey } from '../database/row';
import { drafting, type Sketch } from './sketch';
import type { Column, LeftOut, Table } from './sqlKeys';
import { rowName } from './sqlLinks';
import { readAll, type SqlRead } from './sqlRead';
import { sameName } from './sqlTokens';

export const isSql = (text: string): boolean => /\bCREATE\s+(?:\w+\s+){0,3}TABLE\b/iu.test(text);

/** What of the text has no place in the drawing, by the words of SQL, and how often. */
export const leftOutOfSql = (text: string): LeftOut => readAll(text).left;

export const readSql = (text: string): Sketch => sketchOfTables(readAll(text));
/** The tables that a text tells, in whatever language, as things to be drawn. */
export function sketchOfTables({ tables, references, find }: SqlRead): Sketch {
  const draft = drafting();
  draft.turn('right');
  tables.forEach(({ name, columns, note }) => {
    const rows = columns.map((one) => rowOfColumn({ ...one, keys: keysSaid(one) }));
    const label = withNote(name, note);
    draft.node(name, {
      label,
      shape: 'swimlane',
      areColumns: true,
      rows: rows.length === 0 ? [] : [rows],
      rowNames: columns.map((one) => rowName(name, one.name)),
    });
  });
  references.forEach(({ from, to, columns, targets, onDelete, onUpdate }) => {
    const [child, parent] = [find(from), find(to)];
    if (child === undefined || parent === undefined) return;
    const own = child.columns.filter((one) => columns.some((name) => sameName(name, one.name)));
    const isNeeded = own.every(({ keys }) => keys.has('NN') || keys.has('PK'));
    const isOnly =
      own.length === 1 && own.every((one) => one.keys.has('UK') || isAlone(child, one));
    const main = parent.columns.filter(({ keys }) => keys.has('PK')).map(({ name }) => name);
    const data = [
      { name: ON_DELETE, value: onDelete ?? '' },
      { name: ON_UPDATE, value: onUpdate ?? '' },
    ].filter(({ value }) => value !== '');
    draft.edges.push({
      from: parent.name,
      to: child.name,
      label: '',
      start: isNeeded ? 'ERmandOne' : 'ERzeroToOne',
      end: isOnly ? 'ERzeroToOne' : 'ERzeroToMany',
      fromRow: placeIn(parent, targets.length === 0 ? main : targets),
      toRow: placeIn(child, columns),
      ...(data.length === 0 ? {} : { data }),
    });
  });
  return draft.finish();
}
/** Which row holds a column with that name. Several columns together go from table to table. */
function placeIn({ columns }: Table, names: readonly string[]): number | undefined {
  const at = columns.findIndex((one) => names.some((name) => sameName(name, one.name)));
  return names.length > 1 || at === -1 ? undefined : at;
}
/** In the order that people know. A primary key always has to be filled in. */
export const keysSaid = ({ keys }: Column): ColumnKey[] => [
  ...(['PK', 'FK'] as const).filter((key) => keys.has(key)),
  ...[...keys].filter((key) => key.startsWith('UK')),
  ...(keys.has('NN') && !keys.has('PK') ? (['NN'] as const) : []),
  ...[...keys].filter((key) => key.startsWith('IX')),
];
/** Whether the column is the whole of the key of its table. */
const isAlone = (table: Table, column: Column): boolean =>
  column.keys.has('PK') && table.columns.filter((one) => one.keys.has('PK')).length === 1;
