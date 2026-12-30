/** The words of files whose text a drawing is made of: Mermaid and SQL. */
import { outsideWords, type OutsideWords } from './outsideWords';

export type ToldWords = OutsideWords & {
  /** Above the drawing. */
  readonly told: string;
  /** A change that such a file has no words for. */
  readonly notTold: string;
  /** A table that has more with it than its file of CSV can hold. */
  readonly onlyTable: string;
};

const en: ToldWords = {
  ...outsideWords.en,
  told: 'This diagram is made of the text in its file. Saving changes only what you changed, and leaves the rest of the text as it is. Places, colors and notes beside it are not in the file: the app remembers them for you.',
  notTold:
    'The file was not changed: its text has no words for one of the changes in the diagram. They are still in the app. “Save as” with .megu keeps all of them in a file.',
  onlyTable:
    'The file of CSV holds only the text of the table. Charts and other pages are not in it: the app remembers them for you. “Save as” with .megu keeps all of them in a file.',
};
const ja: ToldWords = {
  ...outsideWords.ja,
  told: 'ファイルの中の文字から作った図です。保存すると、変えた所だけがファイルに書き込まれ、ほかの文字はそのまま残ります。場所、色、横に置いたメモなどはファイルに入らず、このアプリが覚えています。',
  notTold:
    'ファイルは変えていません。図の変更の中に、このファイルの書き方では書けないものがあります。変更はアプリに残っています。「名前を付けて保存」で .megu を選ぶと、全部ファイルに残せます。',
  onlyTable:
    'CSV のファイルに入るのは、表の文字だけです。グラフやほかのページはファイルに入らず、このアプリが覚えています。「名前を付けて保存」で .megu を選ぶと、全部ファイルに残せます。',
};
const zh: ToldWords = {
  ...outsideWords.zh,
  told: '此图由文件中的文本生成。保存时只写入您更改的部分，其余文本保持不变。位置、颜色和旁边的便签等不在文件中，由应用替您记住。',
  notTold:
    '文件没有更改：图中有些更改无法用此文件的写法表达。更改仍保存在应用中。用“另存为”选择 .megu，可以把全部内容保存到文件。',
  onlyTable:
    'CSV 文件只保存表格中的文字。图表和其他页面不在文件中，由应用替您记住。用“另存为”选择 .megu，可以把全部内容保存到文件。',
};
export const toldWords = { en, ja, zh };
