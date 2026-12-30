/** The words around the editor, which has its own. In the languages it has: English, Japanese, Simplified Chinese. */
import { folderWords, type FolderWords } from './folderWords';
import { linkWords, type LinkWords } from './linkWords';
import { toldWords, type ToldWords } from './toldWords';

export type Words = FolderWords &
  LinkWords &
  ToldWords & {
    readonly history: string;
    readonly app: string;
    readonly untitled: string;
    /** The name of the first page of a new drawing. */
    readonly page: string;
    /** The kind of file, in the window that chooses one. */
    readonly files: string;
    readonly edited: string;
    readonly create: string;
    readonly open: string;
    readonly save: string;
    readonly saveAs: string;
    readonly install: string;
    /** How it is done on an iPhone or an iPad. */
    readonly installByHand: string;
    /** The button that loads the newer version that has arrived. */
    readonly update: string;
    readonly notOpened: string;
    /** One of the files that were open last is not there. */
    readonly gone: string;
    /** The file comes from a later version of the app. */
    readonly newer: string;
    readonly notSaved: string;
    /** What a file of Markdown does not keep. */
    readonly markdown: string;
    /** The same for one without a diagram that can be shown. */
    readonly bareMarkdown: string;
    /** The button that shows all drawings. */
    readonly list: string;
    /** The list itself. */
    readonly drawings: string;
    /** The drawing of the app was kept. */
    readonly kept: string;
    /** The name of a drawing. */
    readonly name: string;
    readonly rename: string;
    readonly copy: string;
    readonly remove: string;
    /** For a file, which stays where it is. */
    readonly forget: string;
    /** Beside a drawing that belongs to a file. */
    readonly inFile: string;
    readonly unsavedFile: string;
    /** For a drawing that is in no file yet. */
    readonly saveFile: string;
    /** Below the list. */
    readonly whereKept: string;
    readonly saveAll: string;
    readonly nothingYet: string;
    readonly nothingYetText: string;
    readonly removeText: string;
    readonly forgetText: string;
    readonly forgetUnsaved: string;
    /** A message. */
    readonly elsewhere: string;
    /** The way on that loses nothing. */
    readonly goOn: string;
    readonly more: (name: string) => string;
    readonly copyOf: (name: string | undefined) => string;
    readonly askRemove: (name: string) => string;
    readonly askForget: (name: string) => string;
    /** A file with changes that were never saved is opened again. */
    readonly leftover: Asked;
    readonly discard: Asked;
    readonly overwrite: Asked;
    readonly cancel: string;
  };
type Asked = { readonly title: string; readonly text: string; readonly yes: string };

const en: Words = {
  ...folderWords.en,
  ...linkWords.en,
  ...toldWords.en,
  history: 'History',
  app: 'meguri',
  untitled: 'Untitled',
  page: 'Page 1',
  files: 'Diagrams',
  edited: 'Edited',
  create: 'New',
  open: 'Open',
  save: 'Save',
  saveAs: 'Save as',
  install: 'Install the app',
  installByHand:
    'Press the share button of the browser, then “Add to Home Screen”. The app then opens in a window of its own, also without a network.',
  update: 'Update the app',
  notOpened: 'This file could not be opened. It may be damaged, or no diagram.',
  gone: 'This file is not there any more. It may have been moved, renamed or deleted. “Open” finds it in its new place.',
  newer:
    'This file was saved by a newer version of the app. Open the app again to update it, then try once more.',
  notSaved: 'The file could not be saved. “Save as” puts the diagram in another place.',
  markdown:
    'Each Mermaid diagram of this Markdown file is a page here. Saving changes only their text: places, sizes and shadows are not kept. “Save as” with .megu keeps them. “Edit the whole document” in the File menu is for the words.',
  bareMarkdown:
    'There is no Mermaid diagram in this Markdown file that can be shown here. What you draw is added at its end as one.',
  list: 'All drawings',
  drawings: 'Drawings',
  kept: 'Kept automatically',
  name: 'Name',
  rename: 'Rename',
  copy: 'Duplicate',
  remove: 'Delete',
  forget: 'Remove from the list',
  inFile: 'File',
  unsavedFile: 'File with unsaved changes',
  saveFile: 'Save as a file',
  whereKept:
    'These drawings are only in this browser, and go when you clear its data. Save them as files now and then.',
  saveAll: 'Save all as files (.zip)',
  nothingYet: 'No drawings yet',
  nothingYetText: 'What you draw is kept here by itself.',
  removeText: 'This cannot be undone.',
  forgetText: 'The file stays where it is.',
  forgetUnsaved: 'The file stays where it is. The changes that are not saved in it are lost.',
  elsewhere: 'This drawing is open in another window.',
  goOn: 'Go on with changes',
  more: (name) => `More for “${name}”`,
  copyOf: (name = 'Untitled') => `Copy of ${name}`,
  askRemove: (name) => `Delete “${name}”?`,
  askForget: (name) => `Remove “${name}” from the list?`,
  leftover: {
    title: 'There are changes that were not saved',
    text: 'You changed this file the last time and did not save it. Go on with those changes, or open the file as it is and lose them?',
    yes: 'Open the file',
  },
  discard: {
    title: 'Save your changes?',
    text: 'Without saving, the changes since the last time you saved will be lost.',
    yes: 'Don’t save',
  },
  overwrite: {
    title: 'Replace the file?',
    text: 'It was changed by another program or window after you opened it. Those changes will be lost.',
    yes: 'Replace',
  },
  cancel: 'Cancel',
};
const ja: Words = {
  ...folderWords.ja,
  ...linkWords.ja,
  ...toldWords.ja,
  history: '履歴',
  app: 'meguri',
  untitled: '無題',
  page: 'ページ 1',
  files: '図',
  edited: '未保存の変更あり',
  create: '新規',
  open: '開く',
  save: '保存',
  saveAs: '名前を付けて保存',
  install: 'アプリをインストール',
  installByHand:
    'ブラウザーの共有ボタンを押して、「ホーム画面に追加」を選んでください。独立したウィンドウで開き、ネットワークがなくても使えます。',
  update: 'アプリを更新',
  notOpened: 'このファイルは開けませんでした。壊れているか、図のファイルではない可能性があります。',
  gone: 'このファイルが見つかりません。移動したか、名前が変わったか、削除された可能性があります。「開く」で新しい場所から開けます。',
  newer:
    'このファイルは、新しいバージョンのアプリで保存されています。アプリを開き直して更新してから、もう一度開いてください。',
  notSaved: 'ファイルを保存できませんでした。「名前を付けて保存」で別の場所に保存できます。',
  markdown:
    'この Markdown ファイルの Mermaid の図を、1 つずつページにしています。保存すると図のテキストだけが変わり、場所、大きさ、影は残りません。残したいときは「名前を付けて保存」で .megu にしてください。文章は「ファイル」メニューの「文章全体を直す」で直せます。',
  bareMarkdown:
    'この Markdown ファイルには、ここで表示できる Mermaid の図がありません。図を描いて保存すると、ファイルの最後に入ります。',
  list: '図の一覧',
  drawings: '図の一覧',
  kept: '自動で保存しました',
  name: '名前',
  rename: '名前を変える',
  copy: '複製',
  remove: '削除',
  forget: '一覧から外す',
  inFile: 'ファイル',
  unsavedFile: 'ファイル（未保存の変更あり）',
  saveFile: 'ファイルに保存',
  whereKept:
    'アプリの中の図は、このブラウザーにだけあります。ブラウザーのデータを消すと無くなるので、ときどきファイルに書き出してください。',
  saveAll: 'まとめて書き出す（.zip）',
  nothingYet: 'まだ図がありません',
  nothingYetText: '描いた図は、自動でここに残ります。',
  removeText: '元に戻せません。',
  forgetText: 'ファイルはそのまま残ります。',
  forgetUnsaved: 'ファイルはそのまま残りますが、保存していない変更は失われます。',
  elsewhere: 'この図は、ほかのウィンドウで開いています。',
  goOn: '続きから',
  more: (name) => `「${name}」のメニュー`,
  copyOf: (name = '無題') => `${name} のコピー`,
  askRemove: (name) => `「${name}」を削除しますか？`,
  askForget: (name) => `「${name}」を一覧から外しますか？`,
  leftover: {
    title: '保存していない変更が残っています',
    text: '前にこのファイルを開いたときの変更が、保存されずに残っています。ファイルを開き直すと、その変更は失われます。',
    yes: 'ファイルを開く',
  },
  discard: {
    title: '変更を保存しますか？',
    text: '保存しないと、最後に保存したあとの変更が失われます。',
    yes: '保存しない',
  },
  overwrite: {
    title: 'ファイルを上書きしますか？',
    text: '開いたあとに、ほかのアプリかウィンドウがこのファイルを変更しました。上書きすると、その変更が失われます。',
    yes: '上書きする',
  },
  cancel: 'キャンセル',
};
const zh: Words = {
  ...folderWords.zh,
  ...linkWords.zh,
  ...toldWords.zh,
  history: '历史记录',
  app: 'meguri',
  untitled: '未命名',
  page: '第 1 页',
  files: '图表',
  edited: '有未保存的更改',
  create: '新建',
  open: '打开',
  save: '保存',
  saveAs: '另存为',
  install: '安装应用',
  installByHand:
    '请按浏览器的分享按钮，然后选择“添加到主屏幕”。之后应用会在单独的窗口中打开，没有网络也能使用。',
  update: '更新应用',
  notOpened: '无法打开此文件。文件可能已损坏，或者不是图表文件。',
  gone: '找不到此文件。它可能已被移动、重命名或删除。可以用“打开”从新的位置打开。',
  newer: '此文件由更新版本的应用保存。请重新打开应用以更新，然后再试一次。',
  notSaved: '无法保存文件。可以用“另存为”保存到其他位置。',
  markdown:
    '此 Markdown 文件中的每个 Mermaid 图在这里是一个页面。保存时只更改图的文本，不保留位置、大小和阴影。要保留它们，请用“另存为”保存为 .megu。文字可以用“文件”菜单中的“编辑整个文档”修改。',
  bareMarkdown:
    '此 Markdown 文件中没有可以在这里显示的 Mermaid 图。绘制后保存，图会添加到文件末尾。',
  list: '全部图表',
  drawings: '全部图表',
  kept: '已自动保存',
  name: '名称',
  rename: '重命名',
  copy: '创建副本',
  remove: '删除',
  forget: '从列表中移除',
  inFile: '文件',
  unsavedFile: '文件（有未保存的更改）',
  saveFile: '保存为文件',
  whereKept: '应用中的图表只保存在此浏览器里，清除浏览器数据后就会消失。请不时导出为文件。',
  saveAll: '全部导出（.zip）',
  nothingYet: '还没有图表',
  nothingYetText: '绘制的图表会自动保留在这里。',
  removeText: '此操作无法撤销。',
  forgetText: '文件会保留在原处。',
  forgetUnsaved: '文件会保留在原处，但未保存的更改会丢失。',
  elsewhere: '此图表已在另一个窗口中打开。',
  goOn: '继续编辑',
  more: (name) => `“${name}”的更多操作`,
  copyOf: (name = '未命名') => `${name} 的副本`,
  askRemove: (name) => `删除“${name}”？`,
  askForget: (name) => `从列表中移除“${name}”？`,
  leftover: {
    title: '还有未保存的更改',
    text: '上次打开此文件时所做的更改尚未保存。按文件原样打开会丢失这些更改。',
    yes: '打开文件',
  },
  discard: {
    title: '保存更改？',
    text: '如果不保存，上次保存之后的更改将会丢失。',
    yes: '不保存',
  },
  overwrite: {
    title: '覆盖此文件？',
    text: '打开之后，其他程序或窗口更改了此文件。覆盖后，那些更改将会丢失。',
    yes: '覆盖',
  },
  cancel: '取消',
};

export type Language = 'en' | 'ja' | 'zh-Hans';
export const wordsIn = (language: Language): Words => ({ en, ja, 'zh-Hans': zh })[language];

/** By the first part of the names that browsers give. */
const LANGUAGES = new Map<string, Language>([
  ['en', 'en'],
  ['ja', 'ja'],
  ['zh', 'zh-Hans'],
]);
/** The first of the reader's languages that we have. */
export const languageOf = (wanted: readonly string[]): Language =>
  wanted
    .map((tag) => LANGUAGES.get(tag.toLowerCase().split('-')[0] ?? ''))
    .find((language) => language !== undefined) ?? 'en';
