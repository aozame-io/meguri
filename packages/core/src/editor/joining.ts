/** How a line and columns say that one table of a database refers to another. */
import type { ThingId } from '../brands';
import { rowOfColumn } from '../database/row';
import {
  has,
  mainKeyOf,
  namesFor,
  type Column,
  type Database,
  type DataTable,
} from '../database/tables';
import { typeToRefer } from '../database/types';
import type { Measure } from '../draw/text';
import { newLine } from '../file/fresh';
import { newId } from '../id';
import { endAt, type Line, type Page } from '../model';
import { familyOf } from '../shapes/place';
import { BETWEEN_ROWS, WITHIN_ROWS } from '../written/things';
import {
  freeName,
  newRow,
  signOf,
  signOfChild,
  widened,
  withKey,
  withRows,
  written,
} from './dataRows';
import { inserted } from './edits';

type JoiningOptions = {
  readonly database: (page: Page) => Database;
  readonly measure: Measure;
  /** Where a line goes when its table lies in nothing. */
  readonly layer: () => ThingId;
  readonly route: () => Line['route'];
};
export type Joining = ReturnType<typeof joiningOf>;
export function joiningOf({ database, measure, layer, route }: JoiningOptions) {
  const wide = (page: Page, id: string): Page => widened(page, id, measure);
  /** A line for a column that refers to a table: from the key there, or from the table where that has several or none. */
  const lineTo = (page: Page, parent: DataTable, child: DataTable, column: Column | undefined) => {
    const main = mainKeyOf(parent);
    const [only] = main;
    const isWhole = main.length !== 1 || only === undefined;
    const home = familyOf(page.things).byId.get(child.id)?.parent ?? layer();
    const isNeeded = column === undefined || has(column, 'NN') || has(column, 'PK');
    const line = newLine(
      home,
      endAt(isWhole ? parent.id : only.id),
      endAt(column?.id ?? child.id),
      route(),
    );
    return {
      ...line,
      ...(parent.id === child.id ? WITHIN_ROWS : BETWEEN_ROWS),
      start: signOf(isNeeded ? 'ERmandOne' : 'ERzeroToOne'),
      end: signOf(column === undefined ? 'ERzeroToMany' : signOfChild(column, child)),
    } satisfies Line;
  };
  /** A column that waits for its reference: named as one to that table, and without a line yet. */
  const waiting = (page: Page, child: DataTable, parent: DataTable): Column | undefined => {
    const [target, ...more] = mainKeyOf(parent);
    if (target === undefined || more.length > 0 || child.id === parent.id) return undefined;
    const names = new Set(namesFor(parent, target).map((name) => name.toLowerCase()));
    const { references } = database(page);
    return child.columns.find(
      (column) =>
        !has(column, 'PK') &&
        names.has(column.name.toLowerCase()) &&
        !references.some(({ columns }) => columns.includes(column.id)),
    );
  };
  /** The page with the columns in a table that hold the key of another one, and the line between the two, which comes last. `by` is the column where it is known already. */
  const withReference = (
    page: Page,
    child: DataTable,
    parent: DataTable,
    by?: Column,
  ): { page: Page; column: ThingId } | undefined => {
    const waits = by ?? waiting(page, child, parent);
    const [key] = mainKeyOf(parent);
    if (waits !== undefined && key !== undefined) {
      const type = key.type === '' ? waits.type : typeToRefer(key.type);
      const next = withKey({ ...waits, type }, 'FK', true);
      const changed = wide(written(page, waits.id, next), child.id);
      const line = lineTo(changed, parent, child, { ...next, id: waits.id });
      return { page: inserted(changed, [line]), column: waits.id };
    }
    const shape = familyOf(page.things).byId.get(child.id);
    const width = shape?.kind === 'shape' ? shape.box.width : 0;
    const isOwn = child.id === parent.id;
    const columns: Column[] = [];
    mainKeyOf(parent).forEach((target) => {
      // A table that refers to itself does not have its own key twice, and the first row of a tree has no parent
      const [name = target.name] = isOwn ? [`parent_${target.name}`] : namesFor(parent, target);
      columns.push({
        id: newId(),
        keys: isOwn ? ['FK'] : ['FK', 'NN'],
        name: freeName(name, [...child.columns, ...columns]),
        type: typeToRefer(target.type),
      });
    });
    const [first] = columns;
    if (first === undefined) return undefined;
    const rows = columns.map((one) => ({
      ...newRow(child.id, rowOfColumn(one), width),
      id: one.id,
    }));
    const longer = wide(
      withRows(page, child.id, (old) => [...old, ...rows]),
      child.id,
    );
    const line = lineTo(longer, parent, child, columns.length === 1 ? first : undefined);
    return { page: inserted(longer, [line]), column: first.id };
  };
  return { lineTo, waiting, withReference };
}
