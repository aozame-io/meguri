/** The words for tables, in each language. */
import type { DesignName } from '@meguri-dev/core/internal';

import { DATA_TABLE_WORDS, type DataTableWords } from './dataTableWords';
import type { DesignWords } from './designWords';
import { DYNAMO_WORDS } from './dynamoWords';
import { MONGO_WORDS } from './mongoWords';
import type { TableIconName } from './tableIcon';

export type TableWords = DataTableWords & {
  /** Those of a design for each database. */
  designs: Readonly<Record<DesignName, DesignWords>>;
  /** The title over the buttons. */
  table: string;
  rows: string;
  columns: string;
  /** What each button does. */
  tableActions: Readonly<Record<TableIconName, string>>;
};

export const TABLE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', TableWords>> = {
  en: {
    ...DATA_TABLE_WORDS.en,
    designs: { dynamo: DYNAMO_WORDS.en, mongo: MONGO_WORDS.en },
    table: 'Table',
    rows: 'Rows',
    columns: 'Columns',
    tableActions: {
      'row-before': 'Add a row above',
      'row-after': 'Add a row below',
      'row-back': 'Move the row up',
      'row-on': 'Move the row down',
      'row-remove': 'Delete the row',
      'row-select': 'Select the row',
      'column-before': 'Add a column on the left',
      'column-after': 'Add a column on the right',
      'column-back': 'Move the column left',
      'column-on': 'Move the column right',
      'column-remove': 'Delete the column',
      'column-select': 'Select the column',
      'row-even': 'Same height for the rows',
      'column-even': 'Same width for the columns',
      'lines-all': 'All lines',
      'lines-inner': 'Lines between the cells',
      'lines-outer': 'Lines around the cells',
      'lines-none': 'No lines',
      'lines-top': 'Line above',
      'lines-right': 'Line on the right',
      'lines-bottom': 'Line below',
      'lines-left': 'Line on the left',
      merge: 'Merge the cells',
      split: 'Split the merged cells',
      table: 'Select the whole table',
    },
  },
  ja: {
    ...DATA_TABLE_WORDS.ja,
    designs: { dynamo: DYNAMO_WORDS.ja, mongo: MONGO_WORDS.ja },
    table: '表',
    rows: '行の数',
    columns: '列の数',
    tableActions: {
      'row-before': '上に行を追加',
      'row-after': '下に行を追加',
      'row-back': '行を上へ動かす',
      'row-on': '行を下へ動かす',
      'row-remove': '行を削除',
      'row-select': '行を選ぶ',
      'column-before': '左に列を追加',
      'column-after': '右に列を追加',
      'column-back': '列を左へ動かす',
      'column-on': '列を右へ動かす',
      'column-remove': '列を削除',
      'column-select': '列を選ぶ',
      'row-even': '行の高さをそろえる',
      'column-even': '列の幅をそろえる',
      'lines-all': 'すべての線',
      'lines-inner': 'セルの間の線',
      'lines-outer': 'まわりの線',
      'lines-none': '線なし',
      'lines-top': '上の線',
      'lines-right': '右の線',
      'lines-bottom': '下の線',
      'lines-left': '左の線',
      merge: 'セルを結合',
      split: 'セルの結合を解除',
      table: '表全体を選ぶ',
    },
  },
  zh: {
    ...DATA_TABLE_WORDS.zh,
    designs: { dynamo: DYNAMO_WORDS.zh, mongo: MONGO_WORDS.zh },
    table: '表格',
    rows: '行数',
    columns: '列数',
    tableActions: {
      'row-before': '在上方添加行',
      'row-after': '在下方添加行',
      'row-back': '上移行',
      'row-on': '下移行',
      'row-remove': '删除行',
      'row-select': '选择行',
      'column-before': '在左侧添加列',
      'column-after': '在右侧添加列',
      'column-back': '左移列',
      'column-on': '右移列',
      'column-remove': '删除列',
      'column-select': '选择列',
      'row-even': '使行高相同',
      'column-even': '使列宽相同',
      'lines-all': '所有线条',
      'lines-inner': '单元格之间的线',
      'lines-outer': '外围的线',
      'lines-none': '无线条',
      'lines-top': '上方的线',
      'lines-right': '右侧的线',
      'lines-bottom': '下方的线',
      'lines-left': '左侧的线',
      merge: '合并单元格',
      split: '取消合并单元格',
      table: '选择整个表格',
    },
  },
};
