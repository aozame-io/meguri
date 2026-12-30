/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';
import { CELL_LINE_KINDS, type CellLines, type TableAxis } from '@meguri-dev/core/internal';

import { Heading, ToolButton } from '#najimu-ui';

import { DataTablePart } from './dataTablePart';
import { NumberRow } from './fields';
import { TableIcon, type TableIconName } from './tableIcon';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const MOST = 100;

type TablePartProps = { editor: Editor; commands: Commands; words: DiagramWords };
/** The rows, columns and cells of the chosen table, or of the one that the chosen cells are in. */
export function TablePart({ editor, commands, words }: TablePartProps) {
  const table = commands.table();
  if (table === undefined)
    return <DataTablePart editor={editor} commands={commands} words={words} />;
  const { rows, columns, isPart, canMerge, canSplit, canMove, isLined } = table;
  const button = (
    name: TableIconName,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <ToolButton
      key={name}
      icon={<TableIcon name={name} />}
      label={words.tableActions[name]}
      disabled={disabled}
      pressed={pressed}
      onClick={onClick}
    />
  );
  const lines = (axis: TableAxis) => (
    <div className={s['tools']}>
      {button(`${axis}-before`, () => commands.addLine(axis, true))}
      {button(`${axis}-after`, () => commands.addLine(axis))}
      {button(`${axis}-back`, () => commands.moveLines(axis, -1), !canMove(axis, -1))}
      {button(`${axis}-on`, () => commands.moveLines(axis, 1), !canMove(axis, 1))}
      {button(`${axis}-remove`, () => commands.removeLines(axis))}
      {button(`${axis}-select`, () => commands.selectLines(axis))}
    </div>
  );
  const edge = (name: CellLines) => {
    const isSide = name === 'top' || name === 'right' || name === 'bottom' || name === 'left';
    const pressed = isSide ? isLined(name) : undefined;
    return button(`lines-${name}`, () => commands.lineCells(name), false, pressed);
  };
  return (
    <section className={s['part']} aria-label={words.table}>
      <Heading level={3} className={s['title']}>
        {words.table}
      </Heading>
      {isPart ? (
        <>
          {lines('row')}
          {lines('column')}
          <div className={s['tools']}>
            {button('merge', commands.mergeCells, !canMerge)}
            {button('split', commands.splitCells, !canSplit)}
            {button('table', commands.selectTable)}
          </div>
        </>
      ) : (
        <>
          <NumberRow
            label={words.rows}
            value={rows}
            min={1}
            max={Math.max(MOST, rows)}
            onChange={(count) => commands.resizeTable('row', Math.round(count))}
          />
          <NumberRow
            label={words.columns}
            value={columns}
            min={1}
            max={Math.max(MOST, columns)}
            onChange={(count) => commands.resizeTable('column', Math.round(count))}
          />
          {canSplit ? (
            <div className={s['tools']}>{button('split', commands.splitCells)}</div>
          ) : null}
        </>
      )}
      <div className={s['tools']}>{CELL_LINE_KINDS.map(edge)}</div>
      <div className={s['tools']}>
        {button('row-even', () => commands.evenLines('row'))}
        {button('column-even', () => commands.evenLines('column'))}
      </div>
    </section>
  );
}
