/** The words of the page and the window with the whole text of a file of Markdown, in each language. */
import type { Language } from '@meguri-dev/core/internal';

import type { BlockKind } from './writing';

export type DocumentWords = {
  /** The item of the File menu, and the title of the window. */
  asDocument: string;
  /** The field with the text as it is written, and the part where it is seen as it is read. */
  documentText: string;
  documentHint: string;
  documentRead: string;
  documentClose: string;
  /** Which of the two is shown: the text with its diagrams, or the drawing of one of them. */
  documentViews: string;
  documentAsText: string;
  documentAsDrawing: string;
  /** The page with the whole text: each block is written in where it stands. */
  documentBlock: string;
  documentPlaceholder: string;
  documentEdit: (said: string) => string;
  documentStart: string;
  /** On a drawing with nothing in it: a text takes its place. */
  documentNew: string;
  /** There too: the page becomes a table of cells. */
  newTable: string;
  documentMore: string;
  /** Goes from one change of the text to the one after it. */
  documentNext: string;
  /** Opens the diagram of a block, to draw on it or, where nothing can be changed, to look at it. */
  documentDraw: string;
  documentLook: string;
  /** Below a diagram that no picture can be made of, with the line in it that is the first one not understood. */
  documentUnread: (line: number | undefined) => string;
  documentKind: string;
  documentKinds: Readonly<Record<BlockKind, string>>;
  documentCode: string;
  documentLink: string;
  documentAdd: string;
  documentAdded: Readonly<Record<'code' | 'table' | 'rule' | 'diagram', string>>;
  /** The item of the File menu, and the window, that make a document of the drawing. */
  toDocument: string;
  toDocumentLanguage: Language;
  toDocumentKind: string;
  toDocumentKinds: Readonly<Record<'design' | 'decisions' | 'screens', string>>;
  toDocumentForm: string;
  toDocumentHint: string;
  toDocumentNothing: string;
  /** The button that takes a document that was made before. */
  toDocumentAgain: string;
  toDocumentRenewed: (file: string) => string;
  toDocumentKept: (titles: string) => string;
  toDocumentGone: (titles: string) => string;
  toDocumentOther: (file: string) => string;
  /** In a folder that is open. */
  toDocumentFolderHint: string;
  toDocumentPlace: (way: string) => string;
  toDocumentFound: (way: string) => string;
  toDocumentPut: string;
  toDocumentDone: (way: string) => string;
  toDocumentBusy: (way: string) => string;
  toDocumentClosed: string;
  toDocumentNotPut: string;
  toDocumentInWay: (way: string) => string;
};

export const DOCUMENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', DocumentWords>> = {
  en: {
    asDocument: 'Edit the whole document',
    documentText: 'As it is written',
    documentHint: 'A mermaid code block that you write here becomes a page.',
    documentRead: 'As it is read',
    documentClose: 'Close',
    documentViews: 'What is shown',
    documentAsText: 'Text',
    documentAsDrawing: 'Diagram',
    documentBlock: 'What is written here',
    documentPlaceholder: 'Write here. Markdown works too.',
    documentEdit: (said) => `Edit: ${said}`,
    documentStart: 'Begin to write',
    documentNew: 'Write a document (Markdown)',
    newTable: 'Make a table (rows and columns)',
    documentMore: 'Write on',
    documentNext: 'Next change',
    documentDraw: 'Edit the diagram',
    documentLook: 'Open the diagram',
    documentUnread: (line) =>
      `${line === undefined ? 'This kind of diagram cannot be read here.' : `Line ${String(line)} of this diagram could not be read.`} Its text stays as it is.`,
    documentKind: 'Kind of paragraph',
    documentKinds: {
      text: 'Text',
      heading1: 'Heading 1',
      heading2: 'Heading 2',
      heading3: 'Heading 3',
      bullets: 'Bulleted list',
      numbers: 'Numbered list',
      checks: 'Checklist',
      quote: 'Quote',
    },
    documentCode: 'Code',
    documentLink: 'Link',
    documentAdd: 'Add',
    documentAdded: { code: 'Code block', table: 'Table', rule: 'Line', diagram: 'Diagram' },
    toDocument: 'Make a document of the drawing…',
    toDocumentLanguage: 'en',
    toDocumentKind: 'Document',
    toDocumentKinds: {
      design: 'Design (diagrams, tables, decisions)',
      decisions: 'Decisions and their reasons (ADR)',
      screens: 'Screens and where they lead',
    },
    toDocumentForm: 'Form',
    toDocumentHint:
      'Write between the parts as you like. When the drawing has changed, choose the file here again: only what was made of the drawing is made anew.',
    toDocumentNothing: 'There is nothing in the drawing yet.',
    toDocumentAgain: 'Renew one made before…',
    toDocumentRenewed: (file) =>
      `“${file}” is as the drawing is now. What you wrote in it is still there. Download it, and put it in the place of the old one.`,
    toDocumentKept: (titles) =>
      `Not renewed, since somebody changed what was made of the drawing: ${titles}. Compare these with the drawing yourself.`,
    toDocumentGone: (titles) =>
      `Not in the drawing any more, but somebody wrote about it: ${titles}. Delete it if nobody needs it.`,
    toDocumentOther: (file) => `“${file}” was not made of a drawing here, so it cannot be renewed.`,
    toDocumentFolderHint:
      'Write between the parts as you like. When the drawing has changed, open this window again and save: only what was made of the drawing is made anew.',
    toDocumentPlace: (way) => `It is saved as “${way}”.`,
    toDocumentFound: (way) =>
      `“${way}” as it will be with the drawing of now. What you wrote in it is still there.`,
    toDocumentPut: 'Save to the folder',
    toDocumentDone: (way) => `Saved: “${way}”`,
    toDocumentBusy: (way) =>
      `The app has changes to “${way}” that are not saved. Open it and save them first, so that none of your words are lost.`,
    toDocumentClosed: 'The folder may not be read, so the document is a download.',
    toDocumentNotPut:
      'The document could not be saved. The browser may not write into the folder, or the file is open elsewhere.',
    toDocumentInWay: (way) =>
      `Another file is there as “${way}” by now. It stays as it is. Open this window again.`,
  },
  ja: {
    asDocument: '文章全体を直す',
    documentText: '書いた形',
    documentHint: 'mermaid のコードブロックを書くと、図のページになります。',
    documentRead: '読む形',
    documentClose: '閉じる',
    documentViews: '表示',
    documentAsText: '文章',
    documentAsDrawing: '図',
    documentBlock: 'ここの文章',
    documentPlaceholder: 'ここに書きます。Markdown の書き方も使えます。',
    documentEdit: (said) => `直す: ${said}`,
    documentStart: '書き始める',
    documentNew: '文章を書く（Markdown）',
    newTable: '表を作る（行と列）',
    documentMore: '続きを書く',
    documentNext: '次の変わった所',
    documentDraw: '図を編集',
    documentLook: '図を開く',
    documentUnread: (line) =>
      `${line === undefined ? 'この種類の図は読み取れません。' : `この図の ${String(line)} 行目を読み取れませんでした。`}テキストは元のまま残っています。`,
    documentKind: '段落の種類',
    documentKinds: {
      text: '本文',
      heading1: '見出し 1',
      heading2: '見出し 2',
      heading3: '見出し 3',
      bullets: '箇条書き',
      numbers: '番号付きリスト',
      checks: 'チェックリスト',
      quote: '引用',
    },
    documentCode: 'コード',
    documentLink: 'リンク',
    documentAdd: '追加',
    documentAdded: { code: 'コードブロック', table: '表', rule: '区切り線', diagram: '図' },
    toDocument: '図から文書を作る…',
    toDocumentLanguage: 'ja',
    toDocumentKind: '文書の種類',
    toDocumentKinds: {
      design: '設計書（図、テーブル、決めたこと）',
      decisions: '決めたことの記録（理由、反対意見）',
      screens: '画面の一覧と遷移',
    },
    toDocumentForm: '形式',
    toDocumentHint:
      '間に文章を自由に書き足せます。図を直したら、ここでそのファイルを選び直すと、図から作った所だけが新しくなります。',
    toDocumentNothing: '図にまだ何もありません。',
    toDocumentAgain: '前に作った文書を新しくする…',
    toDocumentRenewed: (file) =>
      `「${file}」を今の図に合わせました。書き足した文章はそのままです。ダウンロードして、前のファイルと置き換えてください。`,
    toDocumentKept: (titles) =>
      `図から作った所に手で直した跡があるため、新しくしていません: ${titles}。図と見比べてください。`,
    toDocumentGone: (titles) =>
      `いまの図にはありませんが、文章が書かれているので残しました: ${titles}。要らなければ消してください。`,
    toDocumentOther: (file) =>
      `「${file}」はここで図から作った文書ではないので、新しくできません。`,
    toDocumentFolderHint:
      '間に文章を自由に書き足せます。図を直したら、もう一度この窓を開いて保存すると、図から作った所だけが新しくなります。',
    toDocumentPlace: (way) => `「${way}」に保存します。`,
    toDocumentFound: (way) =>
      `「${way}」を今の図に合わせると、こうなります。書き足した文章はそのままです。`,
    toDocumentPut: 'フォルダーに保存',
    toDocumentDone: (way) => `保存しました: 「${way}」`,
    toDocumentBusy: (way) =>
      `「${way}」に、まだ保存していない変更があります。書いた文章が消えないように、先にその文書を開いて保存してください。`,
    toDocumentClosed: 'フォルダーを読めないので、文書はダウンロードになります。',
    toDocumentNotPut:
      '文書を保存できませんでした。フォルダーへの書き込みが許可されていないか、ほかで開いている可能性があります。',
    toDocumentInWay: (way) =>
      `「${way}」に別のファイルができていたので、そのまま残しました。この窓を開き直してください。`,
  },
  zh: {
    asDocument: '编辑整个文档',
    documentText: '编写视图',
    documentHint: '在这里写入 mermaid 代码块，就会成为一个图的页面。',
    documentRead: '阅读视图',
    documentClose: '关闭',
    documentViews: '显示',
    documentAsText: '文字',
    documentAsDrawing: '图',
    documentBlock: '这里的文字',
    documentPlaceholder: '在这里书写，也可以使用 Markdown 语法。',
    documentEdit: (said) => `修改：${said}`,
    documentStart: '开始书写',
    documentNew: '撰写文档（Markdown）',
    newTable: '制作表格（行和列）',
    documentMore: '继续书写',
    documentNext: '下一处更改',
    documentDraw: '编辑图',
    documentLook: '打开图',
    documentUnread: (line) =>
      `${line === undefined ? '无法读取这种图。' : `无法读取此图的第 ${String(line)} 行。`}文字保持原样。`,
    documentKind: '段落类型',
    documentKinds: {
      text: '正文',
      heading1: '标题 1',
      heading2: '标题 2',
      heading3: '标题 3',
      bullets: '项目符号列表',
      numbers: '编号列表',
      checks: '任务列表',
      quote: '引用',
    },
    documentCode: '代码',
    documentLink: '链接',
    documentAdd: '添加',
    documentAdded: { code: '代码块', table: '表格', rule: '分隔线', diagram: '图' },
    toDocument: '用图生成文档…',
    toDocumentLanguage: 'zh',
    toDocumentKind: '文档类型',
    toDocumentKinds: {
      design: '设计文档（图、表、决定）',
      decisions: '决定记录（理由、反对意见）',
      screens: '界面一览与跳转',
    },
    toDocumentForm: '格式',
    toDocumentHint:
      '可以在各部分之间自由书写。修改图之后，在这里重新选择该文件，只有由图生成的部分会更新。',
    toDocumentNothing: '图中还没有内容。',
    toDocumentAgain: '更新以前生成的文档…',
    toDocumentRenewed: (file) =>
      `“${file}”已按当前的图更新，您写的文字保持不变。请下载并替换旧文件。`,
    toDocumentKept: (titles) => `由图生成的部分被手动修改过，因此没有更新：${titles}。请与图对照。`,
    toDocumentGone: (titles) =>
      `当前的图中已没有，但因为有人写过文字而保留：${titles}。不需要时请删除。`,
    toDocumentOther: (file) => `“${file}”不是在这里用图生成的文档，无法更新。`,
    toDocumentFolderHint:
      '可以在各部分之间自由书写。修改图之后，再次打开此窗口并保存，只有由图生成的部分会更新。',
    toDocumentPlace: (way) => `将保存为“${way}”。`,
    toDocumentFound: (way) => `“${way}”按当前的图更新后如下，您写的文字保持不变。`,
    toDocumentPut: '保存到文件夹',
    toDocumentDone: (way) => `已保存：“${way}”`,
    toDocumentBusy: (way) =>
      `“${way}”中有尚未保存的更改。为避免丢失您写的文字，请先打开该文档并保存。`,
    toDocumentClosed: '无法读取文件夹，因此文档将以下载方式提供。',
    toDocumentNotPut: '无法保存文档。可能不允许写入该文件夹，或文件正在其他地方打开。',
    toDocumentInWay: (way) => `“${way}”处已有其他文件，已原样保留。请重新打开此窗口。`,
  },
};
