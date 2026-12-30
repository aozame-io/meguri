/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Page } from '@meguri-dev/core';
import { spotName, summed, TOTALS, worthsOf, amountText } from '@meguri-dev/core/later';

import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChartBarIcon,
  FilterIcon,
  GridIcon,
  RedoIcon,
  UndoIcon,
} from '#icons';
import { useMemo, useRef } from '#jsx';
import {
  Menu,
  MenuItem,
  MenuSeparator,
  Notice,
  TextArea,
  ToolButton,
  ToolSeparator,
} from '#najimu-ui';

import { CellsGrid } from './cellsGrid';
import { LookMenus } from './cellsMenus';
import { isOne, listed } from './cellsPlaces';
import { CELLS_WORDS, type CellsWords } from './cellsWords';
import type { DocumentScreenProps } from './documentScreen';
import { FileMenu } from './fileMenu';
import { LineItems } from './lineItems';
import { useCells, type CellsDone } from './useCells';
import { useWriter } from './useWriter';
import { languageOf } from './words';

import s from './cells.module.css';
import d from './diagram.module.css';

export type CellsScreenProps = Omit<DocumentScreenProps, 'view'> & { page: Page };

/** Adding up more cells than this would hold up each movement. */
const MOST_SUMMED = 200_000;
function Below({ done, own }: { done: CellsDone; own: CellsWords }) {
  const { cells, used, lines, left, rowAt } = done;
  const { top, bottom, left: first, right } = used;
  const isMany = !isOne(used) && (bottom - top + 1) * (right - first + 1) <= MOST_SUMMED;
  const found = useMemo(() => {
    if (!isMany) return undefined;
    const worths = worthsOf(cells);
    return summed(
      listed(top, bottom).flatMap((line) =>
        listed(first, right).map((column) => worths.at(rowAt(line), column)),
      ),
    );
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `rowAt` changes with `left`
  }, [cells, left, isMany, top, bottom, first, right]);
  return (
    <p className={s['below']} role="status">
      <span>
        {left === undefined ? own.rows(cells.rows.length) : own.rowsLeft(lines, cells.rows.length)}
      </span>
      {found === undefined || found.filled === 0 ? null : (
        <span>{`${own.count}: ${String(found.filled)}`}</span>
      )}
      {found === undefined || found.numbers === 0 ? null : (
        <>
          <span>{`${own.sum}: ${amountText(found.sum)}`}</span>
          <span>{`${own.average}: ${amountText(found.sum / found.numbers)}`}</span>
        </>
      )}
    </p>
  );
}

/** A page that is a table, in place of the drawing, with a bar of its own. */
export function CellsScreen({ page, ...files }: CellsScreenProps) {
  const { stage, words, readOnly, onSave } = files;
  const { editor } = stage;
  const own = CELLS_WORDS[languageOf(words.offers?.locale ?? '')];
  const done = useCells(stage, page, own, { readOnly, row: files.tableRow });
  const wholeRef = useRef<HTMLDivElement>(null);
  const writer = useWriter(wholeRef, done, { editor, readOnly, onSave });
  /** Whatever a button did, the next key is for the table. */
  const then = (act: () => void) => (): void => {
    writer.commit();
    act();
    setTimeout(() => writer.focus());
  };
  const { cells, spot, failed } = done;
  const name = spotName(spot);
  return (
    <div ref={wholeRef} className={s['screen']}>
      <div className={d['bar']} role="group" aria-label={own.tools}>
        <FileMenu
          {...files}
          isLimited
          fromTextId=""
          templateWindow={undefined}
          onText={() => undefined}
        />
        {readOnly ? null : (
          <>
            <ToolButton
              icon={<UndoIcon />}
              label={words.undo}
              disabled={!editor.canUndo()}
              onClick={then(() => editor.undo())}
            />
            <ToolButton
              icon={<RedoIcon />}
              label={words.redo}
              disabled={!editor.canRedo()}
              onClick={then(() => editor.redo())}
            />
            <ToolSeparator />
            <Menu label={own.lines} icon={<GridIcon />}>
              <LineItems done={done} own={own} />
              <MenuSeparator />
              <MenuItem
                title={own.hasHead}
                checked={cells.headless !== true}
                onClick={done.toggleHead}
              />
            </Menu>
            <ToolButton
              icon={<ArrowUpIcon />}
              label={own.up}
              onClick={then(() => done.order(false))}
            />
            <ToolButton
              icon={<ArrowDownIcon />}
              label={own.down}
              onClick={then(() => done.order(true))}
            />
          </>
        )}
        <ToolButton
          icon={<FilterIcon />}
          label={own.filter}
          pressed={done.filters !== undefined}
          onClick={done.toggleFilter}
        />
        {readOnly ? null : (
          <>
            <ToolSeparator />
            <LookMenus done={done} own={own} words={words} then={then} />
            <Menu label={own.total}>
              {TOTALS.map((total) => (
                <MenuItem
                  key={total}
                  title={own.totals[total]}
                  onClick={then(() => done.total(total))}
                />
              ))}
            </Menu>
            <ToolButton
              icon={<ChartBarIcon />}
              label={own.chart}
              onClick={() => {
                writer.commit();
                done.chart();
              }}
            />
          </>
        )}
      </div>
      <div className={s['content']} data-writer="content">
        <span className={s['name']} aria-hidden="true">
          {name}
        </span>
        <TextArea
          className={s['content-field']}
          size="s"
          rows={1}
          readOnly={readOnly}
          aria-label={`${own.content} ${name}`}
        />
      </div>
      {failed === undefined ? null : (
        <Notice tone="warning" onClose={() => done.setFailed(undefined)}>
          {failed}
        </Notice>
      )}
      <CellsGrid label={page.name} done={done} writer={writer} own={own} readOnly={readOnly} />
      <Below done={done} own={own} />
    </div>
  );
}
