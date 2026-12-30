/** The words of a page that is a table, in each language. They come with it, and not with the start of the editor. */
import type { Language } from '@meguri-dev/core/internal';
import type { LineWay, Total } from '@meguri-dev/core/later';

export type CellsWords = {
  table: string;
  tools: string;
  /** The field over the table with the whole text of the cell. */
  content: string;
  lines: string;
  rowAbove: string;
  rowBelow: string;
  columnBefore: string;
  columnAfter: string;
  removeRows: string;
  removeColumns: string;
  hasHead: string;
  up: string;
  down: string;
  filter: string;
  filterBy: (column: string) => string;
  filterHint: string;
  noneLeft: string;
  total: string;
  totals: Readonly<Record<Total, string>>;
  chart: string;
  chartPage: (page: string) => string;
  cut: string;
  copy: string;
  clear: string;
  fill: string;
  edit: string;
  sum: string;
  average: string;
  count: string;
  rowsLeft: (left: number, all: number) => string;
  rows: (count: number) => string;
  /** What is wrong with a cell. */
  unread: string;
  wrong: Readonly<Record<'circle' | 'zero' | 'gone' | 'value' | 'many', string>>;
  /** How numbers are seen. */
  numbers: string;
  plainNumber: string;
  marks: Readonly<Record<',' | '%' | '¥' | '$' | '€', string>>;
  moreDigits: string;
  fewerDigits: string;
  /** The colors and the lines of cells. */
  look: string;
  noColor: string;
  lineWays: Readonly<Record<LineWay, string>>;
  tooMany: string;
  noNumbers: string;
};

export const CELLS_WORDS: Readonly<Record<Language, CellsWords>> = {
  en: {
    table: 'Table',
    tools: 'Table tools',
    content: 'Content of the cell',
    lines: 'Rows and columns',
    rowAbove: 'Insert a row above',
    rowBelow: 'Insert a row below',
    columnBefore: 'Insert a column to the left',
    columnAfter: 'Insert a column to the right',
    removeRows: 'Delete the rows',
    removeColumns: 'Delete the columns',
    hasHead: 'The first row names the columns',
    up: 'Sort from the smallest',
    down: 'Sort from the largest',
    filter: 'Filter',
    filterBy: (column) => `Filter ${column}`,
    filterHint: 'A word, or >10',
    noneLeft: 'No row fits the filter.',
    total: 'Add a sum',
    totals: { SUM: 'Sum', AVERAGE: 'Average', COUNT: 'Count', MAX: 'Largest', MIN: 'Smallest' },
    chart: 'Make a chart',
    chartPage: (page) => `Charts of ${page}`,
    cut: 'Cut',
    copy: 'Copy',
    clear: 'Empty the cells',
    fill: 'Fill the first row down',
    edit: 'Edit the cell',
    sum: 'Sum',
    average: 'Average',
    count: 'Count',
    rowsLeft: (left, all) => `${String(left)} of ${String(all)} rows`,
    rows: (count) => `${String(count)} rows`,
    unread: 'This sum cannot be read',
    wrong: {
      circle: 'The cell needs its own result',
      zero: 'Divided by 0',
      gone: 'A cell that it names was deleted',
      value: 'There is no number where one is needed',
      many: 'The number is too large, or it takes too long',
    },
    numbers: 'Number format',
    plainNumber: 'As typed',
    marks: {
      ',': '1,234 (thousands)',
      '%': '12% (percent)',
      '¥': '¥1,234 (yen)',
      $: '$1,234 (dollars)',
      '€': '€1,234 (euros)',
    },
    moreDigits: 'More decimals',
    fewerDigits: 'Fewer decimals',
    look: 'Color and borders of cells',
    noColor: 'No color',
    lineWays: {
      all: 'Borders around each cell',
      around: 'Border around the selection',
      below: 'Border below',
      none: 'No borders',
    },
    tooMany: 'That is too much for one table.',
    noNumbers: 'There are no numbers here.',
  },
  ja: {
    table: '表',
    tools: '表の道具',
    content: 'セルの中身',
    lines: '行と列',
    rowAbove: '上に行を入れる',
    rowBelow: '下に行を入れる',
    columnBefore: '左に列を入れる',
    columnAfter: '右に列を入れる',
    removeRows: '行を削除',
    removeColumns: '列を削除',
    hasHead: '1 行目は見出し',
    up: '小さい順に並べ替え',
    down: '大きい順に並べ替え',
    filter: '絞り込み',
    filterBy: (column) => `${column} で絞り込む`,
    filterHint: '言葉か >10',
    noneLeft: '当てはまる行がありません。',
    total: '計算を入れる',
    totals: { SUM: '合計', AVERAGE: '平均', COUNT: '個数', MAX: '最大', MIN: '最小' },
    chart: 'グラフにする',
    chartPage: (page) => `${page} のグラフ`,
    cut: '切り取り',
    copy: 'コピー',
    clear: 'セルを空にする',
    fill: '1 行目を下までコピー',
    edit: 'セルを直す',
    sum: '合計',
    average: '平均',
    count: '個数',
    rowsLeft: (left, all) => `${String(all)} 行のうち ${String(left)} 行`,
    rows: (count) => `${String(count)} 行`,
    unread: 'この式は読めません',
    wrong: {
      circle: '自分の結果を使っています',
      zero: '0 で割っています',
      gone: '使っていたセルが削除されました',
      value: '数字が要る所に、数字がありません',
      many: '数が大きすぎるか、計算に時間がかかりすぎます',
    },
    numbers: '数字の書式',
    plainNumber: '書式なし',
    marks: {
      ',': '1,234（桁区切り）',
      '%': '12%（パーセント）',
      '¥': '¥1,234（円）',
      $: '$1,234（ドル）',
      '€': '€1,234（ユーロ）',
    },
    moreDigits: '小数の桁を増やす',
    fewerDigits: '小数の桁を減らす',
    look: 'セルの色と罫線',
    noColor: '色なし',
    lineWays: {
      all: '格子の罫線',
      around: '外枠の罫線',
      below: '下に罫線',
      none: '罫線なし',
    },
    tooMany: '1 つの表には多すぎます。',
    noNumbers: 'ここには数字がありません。',
  },
  zh: {
    table: '表格',
    tools: '表格工具',
    content: '单元格内容',
    lines: '行和列',
    rowAbove: '在上方插入行',
    rowBelow: '在下方插入行',
    columnBefore: '在左侧插入列',
    columnAfter: '在右侧插入列',
    removeRows: '删除行',
    removeColumns: '删除列',
    hasHead: '第一行是标题',
    up: '从小到大排序',
    down: '从大到小排序',
    filter: '筛选',
    filterBy: (column) => `按 ${column} 筛选`,
    filterHint: '文字或 >10',
    noneLeft: '没有符合条件的行。',
    total: '添加计算',
    totals: { SUM: '求和', AVERAGE: '平均值', COUNT: '计数', MAX: '最大值', MIN: '最小值' },
    chart: '制作图表',
    chartPage: (page) => `${page} 的图表`,
    cut: '剪切',
    copy: '复制',
    clear: '清空单元格',
    fill: '向下填充第一行',
    edit: '编辑单元格',
    sum: '求和',
    average: '平均值',
    count: '计数',
    rowsLeft: (left, all) => `${String(all)} 行中的 ${String(left)} 行`,
    rows: (count) => `${String(count)} 行`,
    unread: '无法读取此公式',
    wrong: {
      circle: '单元格使用了自己的结果',
      zero: '除以 0',
      gone: '所用的单元格已被删除',
      value: '需要数字的地方没有数字',
      many: '数字太大，或计算时间太长',
    },
    numbers: '数字格式',
    plainNumber: '无格式',
    marks: {
      ',': '1,234（千位分隔）',
      '%': '12%（百分比）',
      '¥': '¥1,234（元）',
      $: '$1,234（美元）',
      '€': '€1,234（欧元）',
    },
    moreDigits: '增加小数位',
    fewerDigits: '减少小数位',
    look: '单元格颜色和边框',
    noColor: '无颜色',
    lineWays: {
      all: '所有边框',
      around: '外边框',
      below: '下边框',
      none: '无边框',
    },
    tooMany: '对一个表格来说太多了。',
    noNumbers: '这里没有数字。',
  },
};
