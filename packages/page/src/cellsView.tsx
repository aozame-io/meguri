/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Cells } from '@meguri-dev/core';
import { columnName, isWrong, widthOf, worthsOf } from '@meguri-dev/core/later';
import { Table } from '@najimu/ui/preact';

import s from './view.module.css';

/** More of them would take long to appear. The whole table is in the app. */
const MOST_ROWS = 2000;
type CellsViewProps = { cells: Cells; label: string; more: (count: number) => string };
/** A page that is a table, with its sums worked out. */
export function CellsView({ cells, label, more }: CellsViewProps) {
  const worths = worthsOf(cells);
  const columns = Array.from({ length: widthOf(cells) }, (_, at) => at);
  const left = cells.rows.length - MOST_ROWS;
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard scrolls it
    <div className={s['cells']} tabIndex={0} role="region" aria-label={label}>
      <Table label={label}>
        <thead>
          <tr>
            <th scope="col" aria-label="#" />
            {columns.map((column) => (
              <th key={column} scope="col">
                {columnName(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cells.rows.slice(0, MOST_ROWS).map((_, row) => (
            // oxlint-disable-next-line react/no-array-index-key -- a row is its place, and none of them moves here
            <tr key={row} data-head={row === 0 && cells.headless !== true}>
              <th scope="row">{row + 1}</th>
              {columns.map((column) => {
                const worth = worths.at(row, column);
                return (
                  <td key={column} data-as={isWrong(worth) ? 'wrong' : typeof worth}>
                    {worths.shown(row, column)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Table>
      {left > 0 ? <p>{more(left)}</p> : null}
    </div>
  );
}
