/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { columnName, isWrong, spotName, worthsOf } from '@meguri-dev/core/later';

import { useLayoutEffect, useMemo, useRef, useState } from '#jsx';
import { ContextMenu, TextField } from '#najimu-ui';

import {
  FIELDS,
  isSameNear,
  LETTERS,
  listed,
  nearOf,
  NUMBERS,
  px,
  ROW,
  type Near,
} from './cellsPlaces';
import type { CellsWords } from './cellsWords';
import { cx } from './cx';
import { valueOf, type FieldEvent } from './events';
import { CellItems } from './lineItems';
import type { CellsDone } from './useCells';
import { useEdges } from './useEdges';
import { useHands, type Pulled } from './useHands';
import type { Writer } from './useWriter';

import s from './cells.module.css';

export type CellsGridProps = {
  label: string;
  done: CellsDone;
  writer: Writer;
  own: CellsWords;
  readOnly: boolean;
};

/** The table itself. Only what is near what is seen is made, so that ten thousand rows are as light as ten. */
export function CellsGrid({ label, own, ...given }: CellsGridProps) {
  const { done, writer, readOnly } = given;
  const { cells, chosen, span, filters, left } = done;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [pulled, setPulled] = useState<Pulled | undefined>(undefined);
  const { edges, columns, lines } = useEdges(done, pulled);
  const frozen = cells.headless === true ? 0 : 1;
  const topRoom = LETTERS + frozen * ROW + (filters === undefined ? 0 : FIELDS);
  const wide = edges.at(-1) ?? 0;
  const seenNow = (): Near => {
    const {
      scrollTop = 0,
      scrollLeft = 0,
      clientHeight = 0,
      clientWidth = 0,
    } = scrollRef.current ?? {};
    const seen = { top: scrollTop, left: scrollLeft, height: clientHeight, width: clientWidth };
    return nearOf(seen, edges, lines - frozen);
  };
  const [near, setNear] = useState<Near>(() => seenNow());
  const look = (): void => {
    const next = seenNow();
    setNear((before: Near) => (isSameNear(before, next) ? before : next));
  };
  const xOf = (column: number): number => edges[column] ?? wide;
  const widthAt = (column: number): number => xOf(column + 1) - xOf(column);

  useHands({ ...given, scrollRef, edges, lines, frozen, topRoom, look, onPull: setPulled });
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- only these change what is in sight without a scroll
  useLayoutEffect(look, [edges, lines, frozen]);
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null || chosen.isStill === true) return;
    const { line, column } = chosen.to;
    const [x, y] = [xOf(column), (line - frozen) * ROW];
    const room = { width: scroll.clientWidth - NUMBERS, height: scroll.clientHeight - topRoom };
    if (room.width <= 0 || room.height <= 0) return;
    if (x < scroll.scrollLeft) scroll.scrollLeft = x;
    else if (x + widthAt(column) > scroll.scrollLeft + room.width)
      scroll.scrollLeft = Math.min(x, x + widthAt(column) - room.width);
    if (line < frozen) return;
    if (y < scroll.scrollTop) scroll.scrollTop = y;
    else if (y + ROW > scroll.scrollTop + room.height) scroll.scrollTop = y + ROW - room.height;
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- it goes there once for each choice, and not when a column is made wider
  }, [chosen]);

  const across = listed(near.left, Math.min(near.right, columns - 1));
  const worths = worthsOf(cells);
  const { rowAt } = done;
  const rowOf = (line: number, top: number) => {
    const row = rowAt(line);
    return (
      <div
        key={row}
        role="row"
        aria-rowindex={line + 2}
        className={s['row']}
        style={{ top: px(top) }}
      >
        <span role="rowheader" className={s['number']}>
          {row + 1}
        </span>
        {across.map((column) => {
          const text = cells.rows[row]?.[column] ?? '';
          if (text === '') return null;
          const worth = worths.at(row, column);
          const isBad = isWrong(worth) || worths.isUnread(row, column);
          const why = isWrong(worth) ? own.wrong[worth.wrong] : own.unread;
          return (
            <span
              key={column}
              role="gridcell"
              aria-colindex={column + 2}
              className={cx(
                s['cell'],
                typeof worth === 'number' && s['is-number'],
                isBad && s['is-wrong'],
              )}
              title={isBad ? why : undefined}
              style={{ left: px(NUMBERS + xOf(column)), width: px(widthAt(column)) }}
            >
              {worths.shown(row, column)}
            </span>
          );
        })}
      </div>
    );
  };
  // Moving about draws none of them again
  const rows = useMemo(
    () =>
      listed(near.from, Math.min(near.to, lines - 1 - frozen)).map((at) =>
        rowOf(at + frozen, at * ROW),
      ),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- all that `rowOf` reads comes from these
    [cells, left, near, edges, lines, frozen, own],
  );
  const head = useMemo(
    () => (frozen === 0 ? null : rowOf(0, 0)),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- as above
    [cells, near, edges, frozen, own],
  );
  const columnLines = across.map((column) => (
    <i key={column} className={s['line']} style={{ left: px(NUMBERS + xOf(column + 1) - 1) }} />
  ));
  const isHead = chosen.at.line < frozen;
  const { at } = chosen;
  const name = spotName({ row: rowAt(at.line), column: at.column });
  const said = worths.shown(done.spot.row, done.spot.column);
  /** What is chosen, below the names of the columns or among them. */
  const veil = (from: number, to: number, first: number) =>
    to < from ? null : (
      <span
        className={s['veil']}
        style={{
          top: px((from - first) * ROW),
          height: px((to - from + 1) * ROW),
          left: px(NUMBERS + xOf(span.left)),
          width: px(xOf(span.right + 1) - xOf(span.left)),
        }}
      />
    );
  return (
    <ContextMenu
      className={s['place']}
      label={own.tools}
      menu={<CellItems done={done} writer={writer} own={own} readOnly={readOnly} />}
    >
      <div ref={scrollRef} className={s['scroll']}>
        <div
          role="grid"
          aria-label={label}
          aria-rowcount={done.lines + 1}
          aria-colcount={done.width + 1}
          aria-readonly={readOnly}
          className={s['sheet']}
          style={{
            width: px(NUMBERS + wide),
            height: px(topRoom + (lines - frozen) * ROW),
          }}
        >
          <div
            className={cx(s['writer'], isHead && s['is-head'], writer.isWriting && s['is-writing'])}
            data-writer="cell"
            role="row"
            aria-rowindex={at.line + 2}
            style={{
              top: px(isHead ? LETTERS : topRoom + (at.line - frozen) * ROW),
              left: px(NUMBERS + xOf(at.column)),
            }}
          >
            <div role="gridcell" aria-colindex={at.column + 2}>
              {/* oxlint-disable-next-line react/forbid-elements -- it is the cell itself, over which it lies */}
              <textarea
                className={s['field']}
                style={{ minWidth: px(widthAt(at.column) + 1), minHeight: px(ROW + 1) }}
                rows={1}
                readOnly={readOnly}
                aria-label={`${name} ${said}`}
              />
            </div>
          </div>
          <div className={s['top']} style={{ height: px(topRoom) }}>
            <div role="row" aria-rowindex={1} className={s['letters']}>
              <span className={cx(s['number'], s['corner'])} />
              {across.map((column) => (
                <span
                  key={column}
                  role="columnheader"
                  aria-colindex={column + 2}
                  className={cx(
                    s['letter'],
                    column >= span.left && column <= span.right && s['is-in'],
                  )}
                  style={{ left: px(NUMBERS + xOf(column)), width: px(widthAt(column)) }}
                >
                  {columnName(column)}
                </span>
              ))}
            </div>
            {frozen === 0 ? null : (
              <div className={s['head']}>
                {columnLines}
                {head}
                {veil(span.top, Math.min(span.bottom, 0), 0)}
              </div>
            )}
            {filters === undefined ? null : (
              <div className={s['filters']}>
                <span className={s['number']} />
                {across
                  .filter((column) => column < done.width)
                  .map((column) => (
                    <TextField
                      key={column}
                      size="s"
                      className={s['filter']}
                      aria-label={own.filterBy(
                        (frozen === 1 && worths.shown(0, column)) || columnName(column),
                      )}
                      placeholder={widthAt(column) < 90 ? undefined : own.filterHint}
                      defaultValue={filters.get(column) ?? ''}
                      onInput={(event: FieldEvent) => done.leave(column, valueOf(event))}
                      style={{ left: px(NUMBERS + xOf(column)), width: px(widthAt(column)) }}
                    />
                  ))}
              </div>
            )}
          </div>
          <div
            className={s['rows']}
            style={{ height: px((lines - frozen) * ROW), backgroundSize: `100% ${px(ROW)}` }}
          >
            {columnLines}
            {rows}
            {veil(Math.max(frozen, span.top), Math.min(span.bottom, lines - 1), frozen)}
          </div>
        </div>
      </div>
      {left !== undefined && left.length <= frozen ? (
        <p className={s['none']}>{own.noneLeft}</p>
      ) : null}
    </ContextMenu>
  );
}
