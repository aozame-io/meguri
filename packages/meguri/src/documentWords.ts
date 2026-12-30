/** The words of the page and the window with the whole text of a file of Markdown, in each language. */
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
  documentKind: string;
  documentKinds: Readonly<Record<BlockKind, string>>;
  documentCode: string;
  documentLink: string;
  documentAdd: string;
  documentAdded: Readonly<Record<'code' | 'table' | 'rule' | 'diagram', string>>;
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
  },
};
