/** The words for the list of what is on the page, in each language. */
export type OutlineWords = {
  /** The tabs of the panel on the left. */
  leftPanel: string;
  /** The tab with the list, and the list itself. */
  contents: string;
  noContents: string;
  hideEntry: (name: string) => string;
  lockEntry: (name: string) => string;
  /** How the order is changed. */
  contentsHelp: string;
};

export const OUTLINE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', OutlineWords>> = {
  en: {
    leftPanel: 'What the panel shows',
    contents: 'Contents',
    noContents: 'There is nothing on the page yet.',
    hideEntry: (name) => `Hide “${name}”`,
    lockEntry: (name) => `Lock “${name}”`,
    contentsHelp: 'Drag a line, or press Alt and an arrow key, to change the order.',
  },
  ja: {
    leftPanel: 'パネルに出すもの',
    contents: '中身',
    noContents: 'ページにはまだ何もありません。',
    hideEntry: (name) => `「${name}」を隠す`,
    lockEntry: (name) => `「${name}」をロック`,
    contentsHelp: '行をドラッグするか、Alt+上下の矢印キーで順番を変えられます。',
  },
  zh: {
    leftPanel: '面板显示的内容',
    contents: '内容',
    noContents: '页面上还没有任何内容。',
    hideEntry: (name) => `隐藏“${name}”`,
    lockEntry: (name) => `锁定“${name}”`,
    contentsHelp: '拖动某一行，或按 Alt+上下箭头键，可以更改顺序。',
  },
};
