/** The words of the window that shows the pages to others, in each language. */
export type PresentWords = {
  /** The item of the File menu, and the name of the window. */
  present: string;
  previousPage: string;
  nextPage: string;
  pageOf: (at: number, count: number, name: string) => string;
  /** Fills the screen, or ends that. */
  fullScreen: string;
  presentClose: string;
};

export const PRESENT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PresentWords>> = {
  en: {
    present: 'Present the pages',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageOf: (at, count, name) => `${String(at)} of ${String(count)}: ${name}`,
    fullScreen: 'Full screen',
    presentClose: 'End',
  },
  ja: {
    present: 'ページを発表する',
    previousPage: '前のページ',
    nextPage: '次のページ',
    pageOf: (at, count, name) => `${String(count)} 枚中 ${String(at)} 枚目「${name}」`,
    fullScreen: '画面いっぱいに表示',
    presentClose: '発表を終える',
  },
  zh: {
    present: '演示页面',
    previousPage: '上一页',
    nextPage: '下一页',
    pageOf: (at, count, name) => `第 ${String(at)} 页，共 ${String(count)} 页：${name}`,
    fullScreen: '全屏',
    presentClose: '结束演示',
  },
};
