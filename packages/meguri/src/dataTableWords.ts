/** The words for the tables of a database, in each language. */
import type { DatabaseProblem, SheetTitles } from '@meguri-dev/core/internal';

import { COLUMN_WORDS, type ColumnWords } from './columnWords';
import { MEANING_WORDS, type MeaningWords } from './meaningWords';
import { RELATION_WORDS, type RelationWords } from './relationWords';

/** The names of the table and of the column that it is about. */
type Said = (table: string, column: string) => string;
export type DataTableWords = ColumnWords &
  MeaningWords &
  RelationWords & {
    addTable: string;
    /** What stands in the panel where only tables come to the page, while none is chosen. */
    addTableHint: string;
    /** The window that takes tables as a text there, and the item that opens it. */
    fromSql: string;
    fromSqlHint: string;
    /** The item there for a picture of the page. */
    asPng: string;
    /** Said of a text that is no table, there. */
    onlyTables: string;
    /** The part of the panel for a table, and its fields. */
    dataTable: string;
    /** The list of all of them on the page. */
    dataTableList: string;
    tableName: string;
    tableNote: string;
    /** The list of the columns, and what is done to it. */
    dataColumns: string;
    addDataColumn: string;
    /** A choice of tables: new columns that hold the key of that one. */
    addReference: string;
    /** What stands in a choice where nothing is chosen. */
    noTable: string;
    /** The part for one column. */
    dataColumn: string;
    dataType: string;
    dataStandard: string;
    dataKeys: Readonly<Record<'PK' | 'NN' | 'UK' | 'FK' | 'IX', string>>;
    refersTo: string;
    onDelete: string;
    onDeletes: Readonly<Record<'' | 'CASCADE' | 'SET NULL' | 'RESTRICT', string>>;
    dataMoves: Readonly<Record<'up' | 'down' | 'remove', string>>;
    /** What is not yet right in the tables. */
    dataProblems: string;
    dataProblem: Readonly<Record<DatabaseProblem['kind'], Said>>;
    /** The window with the tables as a text, and the item that opens it. */
    asDatabase: string;
    databaseAs: string;
    databaseSheet: string;
    databaseText: string;
    databaseHint: string;
    /** Said there of tables that are not yet right. */
    databaseCount: (count: number) => string;
    downloadIt: string;
    sheetTitles: SheetTitles;
  };

export const DATA_TABLE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', DataTableWords>> = {
  en: {
    ...COLUMN_WORDS.en,
    ...RELATION_WORDS.en,
    ...MEANING_WORDS.en,
    addTable: 'Add a table',
    addTableHint:
      'Choose a table to change its columns here. To make a relation, drag one of the arrows beside it to the table that refers to it.',
    fromSql: 'Insert from SQL…',
    fromSqlHint: 'Paste CREATE TABLE of SQL. An entity relationship diagram of Mermaid works too.',
    asPng: 'Download as a picture (PNG)',
    onlyTables: 'Only the tables of a database can be put here, such as SQL with CREATE TABLE.',
    dataTable: 'Database table',
    dataTableList: 'Tables of this page',
    tableName: 'Name',
    tableNote: 'Description',
    dataColumns: 'Columns of the table',
    addDataColumn: 'Add a column',
    addReference: 'Add a reference to',
    noTable: 'None',
    dataColumn: 'Column',
    dataType: 'Type',
    dataStandard: 'Default',
    dataKeys: {
      PK: 'Primary key (PK)',
      NN: 'Required (NN)',
      UK: 'Unique (UK)',
      FK: 'Foreign key (FK)',
      IX: 'Index (IX)',
    },
    refersTo: 'Refers to',
    onDelete: 'When that is deleted',
    onDeletes: {
      '': 'Not set',
      CASCADE: 'Delete this too',
      'SET NULL': 'Empty this column',
      RESTRICT: 'Do not allow it',
    },
    dataMoves: {
      up: 'Move the column up',
      down: 'Move the column down',
      remove: 'Delete the column',
    },
    dataProblems: 'Check of the tables',
    dataProblem: {
      sameTable: (table) => `There is more than one table “${table}”.`,
      sameColumn: (table, column) => `“${table}” has more than one column “${column}”.`,
      noName: (table) =>
        table === '' ? 'A table has no name.' : `A column of “${table}” has no name.`,
      noKey: (table) => `“${table}” has no primary key.`,
      noType: (table, column) => `“${table}.${column}” has no type.`,
      noReference: (table, column) =>
        `“${table}.${column}” is a foreign key, but no line says what it refers to.`,
      noColumns: (table, column) =>
        `The line from “${table}” to “${column}” does not say which column refers to it.`,
      otherType: (table, column) =>
        `“${table}.${column}” is of another type than what it refers to.`,
      crowd: () => 'Many to many: this needs a table in between.',
    },
    asDatabase: 'Export the tables (SQL, document)…',
    databaseAs: 'As',
    databaseSheet: 'Table document (Markdown)',
    databaseText: 'Text',
    databaseHint:
      'The tables on this page, as far as the drawing has them. CHECK, views and other settings are not in it.',
    databaseCount: (count) =>
      count === 1
        ? 'One thing in the tables may not be right yet. Close this window and choose nothing: the panel says what.'
        : `${String(count)} things in the tables may not be right yet. Close this window and choose nothing: the panel says what.`,
    downloadIt: 'Download',
    sheetTitles: {
      column: 'Column',
      type: 'Type',
      key: 'Key',
      needed: 'Required',
      standard: 'Default',
      refersTo: 'Refers to',
      note: 'Description',
      yes: 'Yes',
    },
  },
  ja: {
    ...COLUMN_WORDS.ja,
    ...RELATION_WORDS.ja,
    ...MEANING_WORDS.ja,
    addTable: 'テーブルを追加',
    addTableHint:
      'テーブルを選ぶと、ここで列を直せます。リレーションは、選んだテーブルの横の矢印を、参照する側のテーブルまでドラッグします。',
    fromSql: 'SQL から追加…',
    fromSqlHint: 'SQL の CREATE TABLE を貼り付けてください。Mermaid の ER 図も使えます。',
    asPng: '画像でダウンロード（PNG）',
    onlyTables: 'ここに入れられるのは、CREATE TABLE の SQL など、データベースのテーブルだけです。',
    dataTable: 'データベースのテーブル',
    dataTableList: 'このページのテーブル',
    tableName: '名前',
    tableNote: '説明',
    dataColumns: 'テーブルの列',
    addDataColumn: '列を足す',
    addReference: '参照する列を足す',
    noTable: 'なし',
    dataColumn: '列',
    dataType: '型',
    dataStandard: '初期値',
    dataKeys: {
      PK: '主キー（PK）',
      NN: '必須（NN）',
      UK: '重複なし（UK）',
      FK: '外部キー（FK）',
      IX: '索引（IX）',
    },
    refersTo: '参照先',
    onDelete: '参照先を消したとき',
    onDeletes: {
      '': '指定しない',
      CASCADE: 'こちらも消す',
      'SET NULL': 'この列を空にする',
      RESTRICT: '消させない',
    },
    dataMoves: { up: '列を上へ', down: '列を下へ', remove: '列を削除' },
    dataProblems: 'テーブルの点検',
    dataProblem: {
      sameTable: (table) => `「${table}」という名前のテーブルが 2 つ以上あります。`,
      sameColumn: (table, column) => `「${table}」に「${column}」という列が 2 つ以上あります。`,
      noName: (table) =>
        table === '' ? '名前のないテーブルがあります。' : `「${table}」に名前のない列があります。`,
      noKey: (table) => `「${table}」に主キーがありません。`,
      noType: (table, column) => `「${table}.${column}」に型がありません。`,
      noReference: (table, column) =>
        `「${table}.${column}」は外部キーですが、参照先への線がありません。`,
      noColumns: (table, column) =>
        `「${table}」から「${column}」への線は、どの列が参照しているか分かりません。`,
      otherType: (table, column) => `「${table}.${column}」の型が、参照先の列と違います。`,
      crowd: () => '多対多の線です。間にテーブルが要ります。',
    },
    asDatabase: 'テーブルを書き出す（SQL、定義書）…',
    databaseAs: '形式',
    databaseSheet: 'テーブル定義書（Markdown）',
    databaseText: '中身',
    databaseHint: 'このページの図にあるテーブルです。CHECK やビューなどは入りません。',
    databaseCount: (count) =>
      `テーブルに、確かめたほうがよい所が ${String(count)} 件あります。この窓を閉じて何も選ばずにいると、パネルに出ます。`,
    downloadIt: 'ダウンロード',
    sheetTitles: {
      column: '列',
      type: '型',
      key: 'キー',
      needed: '必須',
      standard: '初期値',
      refersTo: '参照先',
      note: '説明',
      yes: '○',
    },
  },
  zh: {
    ...COLUMN_WORDS.zh,
    ...RELATION_WORDS.zh,
    ...MEANING_WORDS.zh,
    addTable: '添加表',
    addTableHint:
      '选中一张表后，可以在这里修改它的列。要建立关系，请把所选表旁边的箭头拖到引用它的表上。',
    fromSql: '从 SQL 添加…',
    fromSqlHint: '请粘贴 SQL 的 CREATE TABLE 语句，也可以使用 Mermaid 的 ER 图。',
    asPng: '下载为图片（PNG）',
    onlyTables: '这里只能放入数据库的表，例如 CREATE TABLE 的 SQL。',
    dataTable: '数据库表',
    dataTableList: '此页面的表',
    tableName: '名称',
    tableNote: '说明',
    dataColumns: '表的列',
    addDataColumn: '添加列',
    addReference: '添加引用列',
    noTable: '无',
    dataColumn: '列',
    dataType: '类型',
    dataStandard: '默认值',
    dataKeys: {
      PK: '主键（PK）',
      NN: '必填（NN）',
      UK: '唯一（UK）',
      FK: '外键（FK）',
      IX: '索引（IX）',
    },
    refersTo: '引用',
    onDelete: '删除被引用的行时',
    onDeletes: {
      '': '不指定',
      CASCADE: '一并删除',
      'SET NULL': '清空此列',
      RESTRICT: '不允许删除',
    },
    dataMoves: { up: '上移列', down: '下移列', remove: '删除列' },
    dataProblems: '检查表',
    dataProblem: {
      sameTable: (table) => `有多个名为“${table}”的表。`,
      sameColumn: (table, column) => `“${table}”中有多个名为“${column}”的列。`,
      noName: (table) => (table === '' ? '有一个表没有名称。' : `“${table}”中有一列没有名称。`),
      noKey: (table) => `“${table}”没有主键。`,
      noType: (table, column) => `“${table}.${column}”没有类型。`,
      noReference: (table, column) => `“${table}.${column}”是外键，但没有连线说明它引用什么。`,
      noColumns: (table, column) => `从“${table}”到“${column}”的连线没有说明由哪一列引用。`,
      otherType: (table, column) => `“${table}.${column}”的类型与所引用的列不同。`,
      crowd: () => '这是多对多关系，中间需要一个表。',
    },
    asDatabase: '导出表（SQL、文档）…',
    databaseAs: '格式',
    databaseSheet: '表定义文档（Markdown）',
    databaseText: '内容',
    databaseHint: '此页面的图中的表。不包含 CHECK、视图等设置。',
    databaseCount: (count) =>
      `表中有 ${String(count)} 处可能需要确认。关闭此窗口并取消所有选择后，面板中会显示具体内容。`,
    downloadIt: '下载',
    sheetTitles: {
      column: '列',
      type: '类型',
      key: '键',
      needed: '必填',
      standard: '默认值',
      refersTo: '引用',
      note: '说明',
      yes: '是',
    },
  },
};
