/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Cells } from '@meguri-dev/core';
import {
  inkOn,
  isWrong,
  lookAt,
  seenIn,
  textAt,
  worthsOf,
  type Span,
  type Spot,
} from '@meguri-dev/core/later';

import { px, ROW } from './cellsPlaces';
import type { CellsWords } from './cellsWords';
import { cx } from './cx';
import type { Reach } from './useHands';

import s from './cells.module.css';

type CellProps = {
  cells: Cells;
  spot: Spot;
  left: number;
  width: number;
  /** Nothing is seen above it: its line cannot lie on that of the row before. */
  isTop: boolean;
  own: CellsWords;
};
/** A cell with something in it, or with a look of its own. */
export function CellSeen({ cells, spot: { row, column }, left, width, isTop, own }: CellProps) {
  const look = lookAt(cells, row, column);
  if (textAt(cells, row, column) === '' && look === undefined) return null;
  const worths = worthsOf(cells);
  const worth = worths.at(row, column);
  const isBad = isWrong(worth) || worths.isUnread(row, column);
  const why = isWrong(worth) ? own.wrong[worth.wrong] : own.unread;
  const fill = look?.fill;
  const ink = fill === undefined || isBad ? undefined : inkOn(fill);
  return (
    <>
      <span
        role="gridcell"
        aria-colindex={column + 2}
        className={cx(
          s['cell'],
          typeof worth === 'number' && s['is-number'],
          isBad && s['is-wrong'],
        )}
        title={isBad ? why : undefined}
        style={{ left: px(left), width: px(width), background: fill, color: ink }}
      >
        {seenIn(cells, worths, row, column)}
      </span>
      {look?.lines === undefined ? null : (
        <i
          className={s['edges']}
          data-sides={look.lines}
          style={{
            top: px(isTop ? 0 : -1),
            height: px(isTop ? ROW : ROW + 1),
            left: px(left - 1),
            width: px(width + 1),
            borderColor: ink,
          }}
        />
      )}
    </>
  );
}

type CornerProps = {
  used: Span;
  reach: Reach | undefined;
  /** The lines that are in this part of the table. */
  from: number;
  to: number;
  xOf: (column: number) => number;
};
/** The corner that the chosen cells are pulled on by, and how far they go. */
export function Corner({ used, reach, from, to, xOf }: CornerProps) {
  const top = Math.max(from, used.top);
  const bottom = Math.min(to, reach?.bottom ?? used.bottom);
  return (
    <>
      {reach === undefined || bottom < top ? null : (
        <span
          className={s['reach']}
          style={{
            top: px((top - from) * ROW),
            height: px((bottom - top + 1) * ROW),
            left: px(xOf(used.left)),
            width: px(xOf(reach.right + 1) - xOf(used.left)),
          }}
        />
      )}
      {used.bottom < from || used.bottom > to ? null : (
        <span
          className={s['corner-grip']}
          data-grip="corner"
          style={{ top: px((used.bottom - from + 1) * ROW), left: px(xOf(used.right + 1)) }}
        />
      )}
    </>
  );
}
