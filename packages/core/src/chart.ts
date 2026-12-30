/** Charts: numbers in a table, drawn as columns, bars, lines or the parts of a circle. */
import type { Color, PageId } from './brands';

export const CHART_KINDS = ['column', 'bar', 'line', 'pie'] as const;
export type ChartKind = (typeof CHART_KINDS)[number];
/** Nothing where a number is missing: that is not 0. */
type ChartValue = number | undefined;
export type ChartRow = { readonly label: string; readonly values: readonly ChartValue[] };
/** The part of a table that a chart shows, such as `A1:C9` of that page. */
export type ChartSource = { readonly page: PageId; readonly range: string };
export type Chart = {
  readonly as: ChartKind;
  /** What is counted: a column of the table, and a color. The parts of a circle are those of the first one. */
  readonly series: readonly string[];
  readonly rows: readonly ChartRow[];
  /** Columns and bars of one row lie on each other, not beside each other. */
  readonly stacked?: boolean | undefined;
  /** Each number is written where it is drawn. */
  readonly numbers?: boolean | undefined;
  /** The series that are drawn as lines over the columns, by their places. */
  readonly lines?: readonly number[] | undefined;
  /** The least and the most number beside it. Left out, they come from the numbers. */
  readonly range?: readonly [number, number] | undefined;
  /** One for each series, or for each part of a circle. Those left out are the usual ones. */
  readonly colors?: readonly Color[] | undefined;
  /** Where its numbers come from. They follow when those change. */
  readonly from?: ChartSource | undefined;
};

/** The name of the form of a new one. */
export const CHART = 'chart';
/** Something to see what it will be like, in no language. */
export const SAMPLE_CHART: Chart = {
  as: 'column',
  series: ['2025', '2026'],
  rows: [
    { label: 'Q1', values: [32, 41] },
    { label: 'Q2', values: [45, 52] },
    { label: 'Q3', values: [38, 60] },
    { label: 'Q4', values: [51, 74] },
  ],
};

/** Neighbors among them are told apart by those too who see few colors. */
const COLORS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
] as const;
const usual = (at: number): Color => COLORS[at % COLORS.length] ?? COLORS[0];
export const chartColor = ({ colors }: Pick<Chart, 'colors'>, at: number): Color =>
  colors?.[at] ?? usual(at);
/** What has a color of its own: each series, or each part of a circle. */
export const coloredIn = ({ as, series, rows }: Chart): readonly string[] =>
  as === 'pie' ? rows.map(({ label }) => label) : series;
/** With another color for one of them. */
export const withChartColor = (chart: Chart, at: number, color: Color): Chart => ({
  ...chart,
  colors: coloredIn(chart).map((_, i) => (i === at ? color : chartColor(chart, i))),
});

/** The chart in the colors of a theme. A color that was chosen by hand stays. */
export function chartInTheme(
  chart: Chart,
  was: readonly string[] | undefined,
  is: readonly Color[],
): Chart {
  const count = Math.max(is.length, chart.colors?.length ?? 0);
  const colors = Array.from({ length: count }, (_, i) => {
    const now = chartColor(chart, i);
    return now === usual(i) || now === was?.[i] ? (is[i] ?? now) : now;
  });
  return colors.every((color, i) => color === chart.colors?.[i]) ? chart : { ...chart, colors };
}

/** As much as can be seen at all, and as a program for tables takes without a word. */
const [MOST_ROWS, MOST_SERIES, LARGEST] = [1000, 50, 1e15];
const soundValue = (value: ChartValue): ChartValue =>
  value === undefined || !Number.isFinite(value)
    ? undefined
    : Math.min(LARGEST, Math.max(-LARGEST, value));
/** With a place in each row for each series, whatever a file says. */
export function soundChart({ range, ...chart }: Chart): Chart {
  const series = chart.series.slice(0, MOST_SERIES);
  const rows = chart.rows.slice(0, MOST_ROWS).map(({ label, values }) => ({
    label,
    values: series.map((_, i) => soundValue(values[i])),
  }));
  const [least = 0, most = 0] = (range ?? []).map(soundValue);
  return { ...chart, series, rows, ...(least < most ? { range: [least, most] } : {}) };
}

/** The chart as the cells of a table: the names of the series above, and the label of each row before its numbers. */
export const chartCells = ({ series, rows }: Chart): string[][] => [
  ['', ...series],
  ...rows.map(({ label, values }) => [
    label,
    ...values.map((value) => (value === undefined ? '' : String(value))),
  ]),
];
/** A number as people write it: with signs between the thousands, a currency or a percent sign, or in wide digits. */
export function numberIn(text: string): number | undefined {
  const plain = text
    .normalize('NFKC')
    .replaceAll(/[\s,_%¥$€£]/gu, '')
    .replace(/^[−–]/u, '-');
  const value = plain === '' ? Number.NaN : Number(plain);
  return Number.isFinite(value) ? value : undefined;
}
const filled = (cell: string | undefined): boolean => cell !== undefined && cell.trim() !== '';
/** The chart with what those cells say. A row or a column with nothing in it is left out. */
export function withCells(chart: Chart, cells: readonly (readonly string[])[]): Chart {
  const [head = [], ...body] = cells;
  const width = Math.max(0, ...cells.map(({ length }) => length));
  const columns = Array.from({ length: width }, (_, at) => at).filter(
    (at) => at > 0 && cells.some((row) => filled(row[at])),
  );
  return soundChart({
    ...chart,
    series: columns.map((at) => head[at]?.trim() ?? ''),
    rows: body
      .filter((row) => row.some(filled))
      .map((row) => ({
        label: row[0]?.trim() ?? '',
        values: columns.map((at) => numberIn(row[at] ?? '')),
      })),
  });
}
/** The cells with others from that place on, as they are pasted. */
export function pastedCells(
  cells: readonly (readonly string[])[],
  texts: readonly (readonly string[])[],
  [top, left]: readonly [row: number, column: number],
): string[][] {
  const height = Math.max(cells.length, top + texts.length);
  return Array.from({ length: height }, (_, row) => {
    const [own = [], put = []] = [cells[row], row < top ? [] : texts[row - top]];
    const width = Math.max(own.length, put.length === 0 ? 0 : left + put.length);
    return Array.from({ length: width }, (__, at) => put[at - left] ?? own[at] ?? '');
  });
}
