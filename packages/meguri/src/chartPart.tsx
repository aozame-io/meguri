/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Chart, Commands, PageId } from '@meguri-dev/core';
import {
  CHART_KINDS,
  cellTextsOf,
  chartCells,
  chartColor,
  coloredIn,
  numberIn,
  pastedCells,
  withCells,
  withChartColor,
} from '@meguri-dev/core/internal';

import { useEffect, useId, useRef, useState } from '#jsx';
import { Button, Choice, Dialog, DialogActions, Heading, Table, TextField } from '#najimu-ui';

import { valueOf, type FieldEvent, type KeyEvent } from './events';
import { ChooseRow, ColorRow } from './fields';
import type { DiagramWords } from './words';

import s from './chart.module.css';
import p from './panel.module.css';

type Cells = readonly (readonly string[])[];
type PasteEvent = FieldEvent & {
  clipboardData: DataTransfer | null;
  preventDefault: () => void;
};

type CellProps = {
  label: string;
  value: string;
  isNumber: boolean;
  onText: (text: string) => void;
  onPaste: (event: PasteEvent) => void;
  onKeyDown: (event: KeyEvent) => void;
};
function Cell({ label, value, isNumber, onText, onPaste, onKeyDown }: CellProps) {
  const ref = useRef<HTMLTableCellElement>(null);
  const isWrong = isNumber && value.trim() !== '' && numberIn(value) === undefined;
  // What is pasted is put into fields that are there already
  useEffect(() => {
    const field = ref.current?.querySelector('input') ?? null;
    if (field !== null && field.value !== value) field.value = value;
  }, [value]);
  return (
    <td ref={ref}>
      <TextField
        className={s['cell']}
        data-as={isNumber ? 'number' : 'name'}
        aria-label={label}
        aria-invalid={isWrong}
        inputMode={isNumber ? 'decimal' : 'text'}
        defaultValue={value}
        onInput={(event: FieldEvent) => onText(valueOf(event))}
        onPaste={onPaste}
        onKeyDown={onKeyDown}
      />
    </td>
  );
}

/** The numbers as a table, with a free row and a free column at the end to go on in. */
function Numbers({
  cells,
  words,
  onCells,
}: {
  cells: Cells;
  words: DiagramWords;
  onCells: (cells: Cells) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = Math.max(1, ...cells.map(({ length }) => length)) + 1;
  const textAt = (row: number, column: number): string => cells[row]?.[column] ?? '';
  const nameOf = (row: number, column: number): string => {
    const [own, other] = [words.chartRow(row), words.chartSeries(column)];
    if (row === 0) return other;
    if (column === 0) return own;
    const [label, series] = [textAt(row, 0), textAt(0, column)];
    return words.chartCell(label === '' ? own : label, series === '' ? other : series);
  };
  const paste = (event: PasteEvent, at: readonly [number, number]): void => {
    const text = (event.clipboardData?.getData('text/plain') ?? '')
      .replaceAll('\r\n', '\n')
      .replace(/\n+$/u, '');
    // One cell is a text like any other, and goes where the caret is
    if (!/[\t\n]/u.test(text)) return;
    event.preventDefault();
    onCells(pastedCells(cells, cellTextsOf(text), at));
  };
  const goDown = (event: KeyEvent, row: number, column: number): void => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    ref.current?.querySelectorAll('tr')[row + 1]?.cells[column]?.querySelector('input')?.focus();
  };
  return (
    <div ref={ref} className={s['table']}>
      <Table label={words.chartNumbers}>
        <tbody>
          {Array.from({ length: cells.length + 1 }, (_, row) => (
            <tr key={row}>
              {Array.from({ length: width }, (__, column) =>
                row === 0 && column === 0 ? (
                  <td key={column} aria-hidden="true" />
                ) : (
                  <Cell
                    key={column}
                    label={nameOf(row, column)}
                    value={textAt(row, column)}
                    isNumber={row > 0 && column > 0}
                    onText={(text) => onCells(pastedCells(cells, [[text]], [row, column]))}
                    onPaste={(event) => paste(event, [row, column])}
                    onKeyDown={(event) => goDown(event, row, column)}
                  />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** More of them than this are not told apart by their colors. */
const MOST_COLORS = 12;

type ChartPartProps = {
  commands: Commands;
  words: DiagramWords;
  /** Whether the drawing still has that page. */
  hasPage: (page: PageId) => boolean;
  onTable: (page: PageId) => void;
};
/** What the chosen chart shows, and how. */
export function ChartPart({ commands, words, hasPage, onTable }: ChartPartProps) {
  const id = useId();
  /** What is in the fields, also where it is no number yet. */
  const [cells, setCells] = useState<Cells>([]);
  const chart = commands.chart();
  if (chart === undefined) return null;
  const from = chart.from !== undefined && hasPage(chart.from.page) ? chart.from : undefined;
  const change = (to: Partial<Chart>): void => commands.setChart({ ...chart, ...to });
  return (
    <section className={p['part']} aria-label={words.chart}>
      <Heading level={3} className={p['title']}>
        {words.chart}
      </Heading>
      <ChooseRow
        label={words.chartKind}
        value={chart.as}
        options={CHART_KINDS.map((kind) => [kind, words.chartKinds[kind]] as const)}
        onChange={(as) => change({ as })}
      />
      {/* Numbers from a table are changed there */}
      {from === undefined ? (
        <Button opens={id} onClick={() => setCells(chartCells(chart))}>
          {words.editNumbers}
        </Button>
      ) : (
        <Button onClick={() => onTable(from.page)}>{words.toTable}</Button>
      )}
      <div className={p['checks']}>
        <Choice
          type="checkbox"
          checked={chart.numbers === true}
          onChange={(on: boolean) => change({ numbers: on ? true : undefined })}
        >
          {words.chartNumbers}
        </Choice>
        {chart.as === 'line' || chart.as === 'pie' ? null : (
          <Choice
            type="checkbox"
            checked={chart.stacked === true}
            onChange={(on: boolean) => change({ stacked: on ? true : undefined })}
          >
            {words.chartStacked}
          </Choice>
        )}
      </div>
      {coloredIn(chart)
        .slice(0, MOST_COLORS)
        .map((name, at) => (
          <ColorRow
            // oxlint-disable-next-line react/no-array-index-key -- two may have the same name
            key={at}
            label={words.chartColor(name === '' ? String(at + 1) : name)}
            value={chartColor(chart, at)}
            words={words}
            onChange={(color) => {
              if (color !== undefined)
                commands.setChart(withChartColor(chart, at, color), `chart color ${String(at)}`);
            }}
          />
        ))}
      <Dialog id={id} title={words.chart} description={words.editNumbersHint} wide>
        <Numbers
          cells={cells}
          words={words}
          onCells={(next) => {
            setCells(next);
            commands.setChart(withCells(chart, next), 'chart numbers');
          }}
        />
        <DialogActions>
          <Button emphasis="strong" closes={id}>
            {words.close}
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
