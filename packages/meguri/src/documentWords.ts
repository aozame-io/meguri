/** The words of the window with the whole text of a file of Markdown, in each language. */
export type DocumentWords = {
  /** The item of the File menu, and the title of the window. */
  asDocument: string;
  /** The field with the text as it is written, and the part where it is seen as it is read. */
  documentText: string;
  documentHint: string;
  documentRead: string;
  documentClose: string;
};

export const DOCUMENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', DocumentWords>> = {
  en: {
    asDocument: 'Edit the whole document',
    documentText: 'As it is written',
    documentHint: 'A mermaid code block that you write here becomes a page.',
    documentRead: 'As it is read',
    documentClose: 'Close',
  },
  ja: {
    asDocument: '文章全体を直す',
    documentText: '書いた形',
    documentHint: 'mermaid のコードブロックを書くと、図のページになります。',
    documentRead: '読む形',
    documentClose: '閉じる',
  },
  zh: {
    asDocument: '编辑整个文档',
    documentText: '编写视图',
    documentHint: '在这里写入 mermaid 代码块，就会成为一个图的页面。',
    documentRead: '阅读视图',
    documentClose: '关闭',
  },
};
