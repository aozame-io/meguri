/** The words of the folder in the list of drawings, and of finding one there. */
export type FolderWords = {
  readonly seek: string;
  readonly notFound: string;
  /** Shows the drawings of a folder. */
  readonly openFolder: string;
  readonly aboutFolder: string;
  /** Shows all files of the folder, not only those of drawings. */
  readonly allFiles: string;
  /** Shows the documents of the project in the folder, or begins them. */
  readonly project: string;
  readonly otherFolder: string;
  readonly closeFolder: string;
  /** The browser asks for it again after a new start. */
  readonly unlockFolder: string;
  readonly lockedFolder: string;
  readonly lookingFolder: string;
  readonly emptyFolder: string;
  /** A message. */
  readonly noFolder: string;
};

const en: FolderWords = {
  seek: 'Find a drawing by its name or its text',
  notFound: 'No drawing has this in its name or its text.',
  openFolder: 'Open a folder',
  aboutFolder:
    'Open a folder on your computer to edit its drawings and texts from here, and to see its PDFs and pictures. It can hold the documents of a project and their progress too.',
  allFiles: 'All files',
  project: 'Project documents',
  otherFolder: 'Open another',
  closeFolder: 'Close the folder',
  unlockFolder: 'Show the drawings',
  lockedFolder: 'The browser asks once more whether the app may look into this folder.',
  lookingFolder: 'Looking for drawings…',
  emptyFolder: 'There is no drawing in this folder.',
  noFolder: 'The folder could not be opened.',
};
const ja: FolderWords = {
  seek: '名前や中の文字で図を探す',
  notFound: '名前にも中の文字にも、当てはまる図はありません。',
  openFolder: 'フォルダーを開く',
  aboutFolder:
    'パソコンのフォルダーを開くと、中の図や文章をここから直せて、PDF や画像も見られます。開発の資料と進み具合もまとめられます。',
  allFiles: 'すべてのファイル',
  project: '開発の資料と進み具合',
  otherFolder: 'ほかのフォルダー',
  closeFolder: 'フォルダーを閉じる',
  unlockFolder: '図を表示',
  lockedFolder: 'このフォルダーを見てよいか、ブラウザーがもう一度確認します。',
  lookingFolder: '図を探しています…',
  emptyFolder: 'このフォルダーに図はありません。',
  noFolder: 'フォルダーを開けませんでした。',
};
const zh: FolderWords = {
  seek: '按名称或图中文字查找',
  notFound: '没有名称或文字匹配的图表。',
  openFolder: '打开文件夹',
  aboutFolder:
    '打开电脑上的文件夹后，可以在这里编辑其中的图和文档，也能查看 PDF 和图片，还可以汇总项目文档与进度。',
  allFiles: '所有文件',
  project: '项目文档与进度',
  otherFolder: '其他文件夹',
  closeFolder: '关闭文件夹',
  unlockFolder: '显示图表',
  lockedFolder: '浏览器会再次询问是否允许此应用查看该文件夹。',
  lookingFolder: '正在查找图表…',
  emptyFolder: '此文件夹中没有图表。',
  noFolder: '无法打开该文件夹。',
};
export const folderWords = { en, ja, zh };
