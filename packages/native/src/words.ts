/** What the app says itself, in the language of the system. */
export type Words = {
  untitled: string;
  page: string;
  /** A file of this program, in the window that chooses one. */
  drawing: string;
  no: string;
  /** The drawing is closed or replaced, and was not saved. */
  unsaved: { title: string; text: string; yes: string };
  /** Another program has written the file. */
  overwrite: { title: string; text: string; yes: string };
  notOpened: { title: string; text: string };
  notSaved: { title: string; text: string };
};

const en: Words = {
  untitled: 'Untitled',
  page: 'Page-1',
  drawing: 'Drawings',
  no: 'Cancel',
  unsaved: {
    title: 'The drawing is not saved',
    text: 'What you changed will be lost.',
    yes: 'Do not save',
  },
  overwrite: {
    title: 'The file was changed by another program',
    text: 'Saving replaces what was changed there.',
    yes: 'Replace',
  },
  notOpened: {
    title: 'The file could not be opened',
    text: 'It is not a drawing, or it is damaged.',
  },
  notSaved: { title: 'The file could not be saved', text: 'Try to save it in another place.' },
};
const ja: Words = {
  untitled: '無題',
  page: 'ページ1',
  drawing: '図',
  no: 'キャンセル',
  unsaved: {
    title: '図が保存されていません',
    text: '変更した内容は失われます。',
    yes: '保存しない',
  },
  overwrite: {
    title: 'ほかのアプリがこのファイルを変更しました',
    text: '保存すると、そこでの変更は置き換えられます。',
    yes: '置き換える',
  },
  notOpened: {
    title: 'ファイルを開けませんでした',
    text: '図のファイルではないか、壊れています。',
  },
  notSaved: { title: 'ファイルを保存できませんでした', text: '別の場所に保存してみてください。' },
};
const zh: Words = {
  untitled: '未命名',
  page: '第 1 页',
  drawing: '图',
  no: '取消',
  unsaved: { title: '图尚未保存', text: '您所做的更改将会丢失。', yes: '不保存' },
  overwrite: {
    title: '其他应用更改了此文件',
    text: '保存会替换那里的更改。',
    yes: '替换',
  },
  notOpened: { title: '无法打开文件', text: '它不是图文件，或已损坏。' },
  notSaved: { title: '无法保存文件', text: '请尝试保存到其他位置。' },
};

export const wordsFor = (language: string): Words =>
  ({ ja, zh })[language.slice(0, 2).toLowerCase()] ?? en;
