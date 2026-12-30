/** The words of files whose text a drawing is made of: Mermaid and SQL. */
import type { Diagram } from 'meguri/preact';

import { outsideWords, type OutsideWords } from './outsideWords';

export type ToldWords = OutsideWords & {
  /** Above the drawing. */
  readonly told: string;
  /** A change that such a file has no words for. */
  readonly notTold: string;
  /** A table that has more with it than its file of CSV can hold. */
  readonly onlyTable: string;
  /** What of a workbook of Excel is not in the tables. */
  /** The file was not opened, as nothing can be made of one of its lines. */
  readonly unreadLine: (line: number) => string;
  /** Diagrams of Mermaid in a file of Markdown that stay a text, by where they are not understood. */
  readonly unreadBlocks: (lines: readonly number[]) => string;
  readonly unread: (what: ReadonlySet<Unread>) => string;
};

type Unread = NonNullable<Diagram['unread']> extends ReadonlySet<infer One> ? One : never;
const listed = (
  names: Readonly<Record<Unread, string>>,
  what: ReadonlySet<Unread>,
  between: string,
): string => [...what].map((one) => names[one]).join(between);
const EN: Readonly<Record<Unread, string>> = {
  look: 'colored or bold letters and conditional formatting',
  merged: 'merged cells',
  sums: 'some sums (their results are here)',
  hidden: 'hidden sheets',
  pictures: 'pictures and charts',
};
const JA: Readonly<Record<Unread, string>> = {
  look: '文字の色や太さ、条件付き書式',
  merged: 'セルの結合',
  sums: '一部の計算式（結果の値だけ入れました）',
  hidden: '非表示のシート',
  pictures: '画像とグラフ',
};
const ZH: Readonly<Record<Unread, string>> = {
  look: '文字的颜色和粗细、条件格式',
  merged: '合并的单元格',
  sums: '部分公式（只保留了结果）',
  hidden: '隐藏的工作表',
  pictures: '图片和图表',
};

const en: ToldWords = {
  ...outsideWords.en,
  told: 'This diagram is made of the text in its file. Saving changes only what you changed, and leaves the rest of the text as it is. Places, colors and notes beside it are not in the file: the app remembers them for you.',
  notTold:
    'The file was not changed: its text has no words for one of the changes in the diagram. They are still in the app. “Save as” with .megu keeps all of them in a file.',
  onlyTable:
    'The file of CSV holds only the text of the table. Number formats, colors, borders, charts and other pages are not in it: the app remembers them for you. “Save as” with .megu keeps all of them in a file.',
  unreadLine: (line) =>
    `This file could not be opened: line ${String(line)} could not be read. The file is not changed.`,
  unreadBlocks: (lines) =>
    `${lines.length === 1 ? 'A diagram' : `${String(lines.length)} diagrams`} of Mermaid in this file could not be read (line ${lines.join(', ')}). The text stays in the file as it is.`,
  unread: (what) =>
    `The tables of the Excel file are here, without its ${listed(EN, what, ', ')}. The file itself is not changed: “Save” makes a new one.`,
};
const ja: ToldWords = {
  ...outsideWords.ja,
  told: 'ファイルの中の文字から作った図です。保存すると、変えた所だけがファイルに書き込まれ、ほかの文字はそのまま残ります。場所、色、横に置いたメモなどはファイルに入らず、このアプリが覚えています。',
  notTold:
    'ファイルは変えていません。図の変更の中に、このファイルの書き方では書けないものがあります。変更はアプリに残っています。「名前を付けて保存」で .megu を選ぶと、全部ファイルに残せます。',
  onlyTable:
    'CSV のファイルに入るのは、表の文字だけです。数字の書式、色、罫線、グラフ、ほかのページはファイルに入らず、このアプリが覚えています。「名前を付けて保存」で .megu を選ぶと、全部ファイルに残せます。',
  unreadLine: (line) =>
    `このファイルは開けませんでした。${String(line)} 行目を読み取れません。ファイルは変わっていません。`,
  unreadBlocks: (lines) =>
    `このファイルには、読み取れない Mermaid の図が ${String(lines.length)} つあります（${lines.join('、')} 行目）。テキストは元のままファイルに残ります。`,
  unread: (what) =>
    `Excel のファイルから表を読み込みました。次のものは入っていません: ${listed(JA, what, '、')}。元のファイルは変わりません。保存すると新しいファイルになります。`,
};
const zh: ToldWords = {
  ...outsideWords.zh,
  told: '此图由文件中的文本生成。保存时只写入您更改的部分，其余文本保持不变。位置、颜色和旁边的便签等不在文件中，由应用替您记住。',
  notTold:
    '文件没有更改：图中有些更改无法用此文件的写法表达。更改仍保存在应用中。用“另存为”选择 .megu，可以把全部内容保存到文件。',
  onlyTable:
    'CSV 文件只保存表格中的文字。数字格式、颜色、边框、图表和其他页面不在文件中，由应用替您记住。用“另存为”选择 .megu，可以把全部内容保存到文件。',
  unreadLine: (line) => `无法打开此文件：无法读取第 ${String(line)} 行。文件没有更改。`,
  unreadBlocks: (lines) =>
    `此文件中有 ${String(lines.length)} 个 Mermaid 图无法读取（第 ${lines.join('、')} 行）。文字会原样保留在文件中。`,
  unread: (what) =>
    `已从 Excel 文件读取表格，以下内容未读取：${listed(ZH, what, '、')}。原文件不会更改，保存时会生成新文件。`,
};
export const toldWords = { en, ja, zh };
