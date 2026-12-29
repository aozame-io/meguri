/** The words around the editor, which has its own. In the languages it has: English, Japanese, Simplified Chinese. */
export type Words = {
  readonly app: string;
  readonly untitled: string;
  /** The name of the first page of a new drawing. */
  readonly page: string;
  /** The kind of file, in the window that chooses one. */
  readonly files: string;
  readonly edited: string;
  readonly create: string;
  readonly open: string;
  /** The menu with the files that were open last. */
  readonly recent: string;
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
  readonly discard: Asked;
  readonly overwrite: Asked;
  readonly cancel: string;
};
type Asked = { readonly title: string; readonly text: string; readonly yes: string };

const en: Words = {
  app: 'meguri',
  untitled: 'Untitled',
  page: 'Page 1',
  files: 'Diagrams',
  edited: 'Edited',
  create: 'New',
  open: 'Open',
  recent: 'Recent',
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
  app: 'meguri',
  untitled: '無題',
  page: 'ページ 1',
  files: '図',
  edited: '未保存の変更あり',
  create: '新規',
  open: '開く',
  recent: '最近のファイル',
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
  app: 'meguri',
  untitled: '未命名',
  page: '第 1 页',
  files: '图表',
  edited: '有未保存的更改',
  create: '新建',
  open: '打开',
  recent: '最近的文件',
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
