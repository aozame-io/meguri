/** The words of looking at files. They are loaded with what shows them. */
import type { Language } from './words';

export type FilesWords = {
  readonly back: string;
  /** The files of the folder, for screen readers. */
  readonly files: string;
  readonly choose: string;
  readonly chooseText: string;
  /** Opens it as a drawing, or a text, that can be changed. */
  readonly edit: string;
  readonly noKind: string;
  readonly noKindText: string;
  readonly notRead: string;
  readonly notSaved: string;
  readonly emptyFolder: string;
  readonly folderNotRead: string;
  readonly cut: string;
  /** The text is in letters that cannot be written. */
  readonly old: string;
  readonly locked: string;
  readonly smaller: string;
  readonly larger: string;
  readonly page: (page: number, count: number) => string;
};

const en: FilesWords = {
  back: 'Back to the list',
  files: 'Files',
  choose: 'Choose a file',
  chooseText: 'PDFs, pictures, texts and drawings are shown here.',
  edit: 'Edit',
  noKind: 'This kind of file cannot be shown',
  noKindText: 'Open it in the program that it was made with.',
  notRead: 'This file could not be read. It may have been moved, or be damaged.',
  notSaved: 'The file could not be saved. What you typed is still here.',
  emptyFolder: 'There is no file in this folder.',
  folderNotRead: 'This folder could not be read.',
  cut: 'The file is long. Only its first part is shown, and it cannot be changed here.',
  old: 'This text is in Shift_JIS. It can be read here, but not changed. As UTF-8 it could be.',
  locked: 'This PDF has a password, and cannot be shown here.',
  smaller: 'Smaller',
  larger: 'Larger',
  page: (page, count) => `Page ${String(page)} of ${String(count)}`,
};
const ja: FilesWords = {
  back: '一覧に戻る',
  files: 'ファイル',
  choose: 'ファイルを選んでください',
  chooseText: 'PDF、画像、テキスト、図がここに表示されます。',
  edit: '編集する',
  noKind: 'この種類のファイルは表示できません',
  noKindText: '作ったときのアプリで開いてください。',
  notRead: 'ファイルを読めませんでした。移動されたか、壊れている可能性があります。',
  notSaved: 'ファイルを保存できませんでした。入力した内容は、ここに残っています。',
  emptyFolder: 'このフォルダーにファイルはありません。',
  folderNotRead: 'このフォルダーを読めませんでした。',
  cut: '長いファイルなので、始めの部分だけを表示しています。ここでは変更できません。',
  old: '文字コードが Shift_JIS のファイルなので、見るだけです。UTF-8 にすると変更できます。',
  locked: 'パスワードが付いた PDF は、ここでは表示できません。',
  smaller: '縮小',
  larger: '拡大',
  page: (page, count) => `${String(count)} ページ中 ${String(page)} ページ`,
};
const zh: FilesWords = {
  back: '返回列表',
  files: '文件',
  choose: '请选择文件',
  chooseText: 'PDF、图片、文本和图表会显示在这里。',
  edit: '编辑',
  noKind: '无法显示这种文件',
  noKindText: '请用创建它的应用打开。',
  notRead: '无法读取该文件。它可能已被移动或损坏。',
  notSaved: '无法保存文件。输入的内容仍保留在这里。',
  emptyFolder: '此文件夹中没有文件。',
  folderNotRead: '无法读取此文件夹。',
  cut: '文件较长，只显示开头部分，不能在这里更改。',
  old: '此文件的编码是 Shift_JIS，只能查看。转换为 UTF-8 后可以更改。',
  locked: '此 PDF 设有密码，无法在这里显示。',
  smaller: '缩小',
  larger: '放大',
  page: (page, count) => `第 ${String(page)} 页，共 ${String(count)} 页`,
};
export const filesWords: Readonly<Record<Language, FilesWords>> = { en, ja, 'zh-Hans': zh };
