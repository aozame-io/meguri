import type { ChartKind } from '@meguri-dev/core';

/** The words about charts, in each language. */
export type ChartWords = {
  chart: string;
  chartKind: string;
  chartKinds: Readonly<Record<ChartKind, string>>;
  chartStacked: string;
  chartNumbers: string;
  /** The button that opens the table with the numbers. */
  editNumbers: string;
  /** In place of these when the numbers come from a page that is a table. */
  toTable: string;
  editNumbersHint: string;
  /** The names of the fields of that table, for screen readers. */
  chartSeries: (at: number) => string;
  chartRow: (at: number) => string;
  chartCell: (row: string, series: string) => string;
  chartColor: (name: string) => string;
};

export const CHART_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ChartWords>> = {
  en: {
    chart: 'Chart',
    chartKind: 'Kind',
    chartKinds: { column: 'Columns', bar: 'Bars', line: 'Lines', pie: 'Pie' },
    chartStacked: 'On each other',
    chartNumbers: 'Show the numbers',
    editNumbers: 'Edit the numbers…',
    toTable: 'Open the table',
    editNumbersHint:
      'You can paste cells from a spreadsheet. A row or a column with nothing in it is left out.',
    chartSeries: (at) => `Name of column ${String(at)}`,
    chartRow: (at) => `Name of row ${String(at)}`,
    chartCell: (row, series) => `${row}, ${series}`,
    chartColor: (name) => `Color of ${name}`,
  },
  ja: {
    chart: 'グラフ',
    chartKind: '種類',
    chartKinds: { column: '縦棒', bar: '横棒', line: '折れ線', pie: '円' },
    chartStacked: '積み上げる',
    chartNumbers: '数字を表示',
    editNumbers: '数字を直す…',
    toTable: '元の表を開く',
    editNumbersHint:
      '表計算ソフトのセルを貼り付けられます。何も入っていない行と列は、グラフに出ません。',
    chartSeries: (at) => `${String(at)} 列目の名前`,
    chartRow: (at) => `${String(at)} 行目の名前`,
    chartCell: (row, series) => `${row}、${series}`,
    chartColor: (name) => `${name}の色`,
  },
  zh: {
    chart: '图表',
    chartKind: '类型',
    chartKinds: { column: '柱形图', bar: '条形图', line: '折线图', pie: '饼图' },
    chartStacked: '堆叠',
    chartNumbers: '显示数字',
    editNumbers: '编辑数字…',
    toTable: '打开原表格',
    editNumbersHint: '可以粘贴电子表格中的单元格。空的行和列不会显示在图表中。',
    chartSeries: (at) => `第 ${String(at)} 列的名称`,
    chartRow: (at) => `第 ${String(at)} 行的名称`,
    chartCell: (row, series) => `${row}，${series}`,
    chartColor: (name) => `${name}的颜色`,
  },
};
