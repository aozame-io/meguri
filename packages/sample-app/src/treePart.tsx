/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The rows of a table that refers to itself, as a chart: which is in which. In each box there can be the rows of another table that refer to it. */
import { OrgChart, type OrgUnit } from '@najimu/organization/preact';
import { Muted } from '@najimu/ui/preact';
import type { StepData } from 'meguri/preact';

import type { Row } from './store';
import { insidesOf, upIn } from './summary';
import { nameOf, valueOf, type Field, type Library, type Table } from './tables';
import { parentsIn } from './tree';
import { say } from './words';

/** In a box there is room for so many. */
const MOST = 8;
/** For those that are in none of the boxes. */
const ALONE = '';

type InsideProps = {
  table: Table;
  rows: readonly Row[];
  /** The column that says in which box each of them is. */
  by: Field;
  library: Library;
};
/** The rows in a box, each with its name and the next thing that is said of it. */
function Inside({ table, rows, by, library }: InsideProps) {
  if (rows.length === 0) return null;
  const [, more] = table.fields.filter(
    (field) => (field.asks === 'text' || field.asks === 'row') && field !== by,
  );
  const left = rows.length - MOST;
  return (
    <ul className="staff">
      {rows.slice(0, MOST).map((row) => {
        const says =
          more === undefined || valueOf(row, more) === ''
            ? ''
            : library.says(more, valueOf(row, more));
        return (
          <li key={row.id}>
            {nameOf(table, row)}
            {says !== '' && <Muted>{says}</Muted>}
          </li>
        );
      })}
      {left > 0 && (
        <li>
          <Muted>{say(`and ${left} more`, `ほか ${left} 件`)}</Muted>
        </li>
      )}
    </ul>
  );
}

type Props = { title: string; table: Table; data: StepData; library: Library };
export function TreePart({ title, table, data, library }: Props) {
  const rows = library.rowsOf(table.id);
  const up = upIn(table);
  if (up === undefined) return null;
  const parents = parentsIn(rows.map((row) => [row.id, valueOf(row, up)] as const));
  const below = (parent: string | undefined): OrgUnit[] =>
    rows
      .filter(({ id }) => parents.get(id) === parent)
      .map((row) => ({ id: row.id, title: nameOf(table, row), children: below(row.id) }));
  const inside = insidesOf(table, library.sources).find(({ field }) => field.id === data['inside']);
  const known = new Set(rows.map(({ id }) => id));
  const groups = Map.groupBy(inside === undefined ? [] : library.rowsOf(inside.table.id), (row) => {
    const value = inside === undefined ? '' : valueOf(row, inside.field);
    return known.has(value) ? value : ALONE;
  });
  const none = inside?.field.title ?? '';
  const units = [
    ...below(undefined),
    ...(groups.has(ALONE) ? [{ id: ALONE, title: say(`No ${none}`, `${none}なし`) }] : []),
  ];
  return (
    <OrgChart label={title} units={units} defaultExpanded={[...known]}>
      {({ id }) =>
        inside === undefined ? null : (
          <Inside
            table={inside.table}
            rows={groups.get(id) ?? []}
            by={inside.field}
            library={library}
          />
        )
      }
    </OrgChart>
  );
}
