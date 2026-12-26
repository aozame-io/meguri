/** What the search says when it puts other words in the place of those it has found, and what the one for actions says. */
export type FindWords = {
  /** The button that shows the field for the other words. */
  replaceMode: string;
  replaceBy: string;
  replaceOne: string;
  replaceEvery: string;
  /** How many texts were changed. */
  replaced: (count: number) => string;
  /** The window that finds a button or an item of a menu by its name. */
  actions: string;
  findAction: string;
  actionCount: (count: number) => string;
};

export const FIND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FindWords>> = {
  en: {
    replaceMode: 'Find and replace',
    replaceBy: 'Replace with',
    replaceOne: 'Replace',
    replaceEvery: 'Replace all',
    replaced: (count) => `${String(count)} changed`,
    actions: 'Actions',
    findAction: 'Find an action…',
    actionCount: (count) => (count === 1 ? '1 action' : `${String(count)} actions`),
  },
  ja: {
    replaceMode: '文字を置き換える',
    replaceBy: '置き換え後の文字',
    replaceOne: '置き換え',
    replaceEvery: 'すべて置き換え',
    replaced: (count) => `${String(count)} 件を変更`,
    actions: '操作',
    findAction: '操作を探す…',
    actionCount: (count) => `${String(count)} 件の操作`,
  },
  zh: {
    replaceMode: '查找和替换',
    replaceBy: '替换为',
    replaceOne: '替换',
    replaceEvery: '全部替换',
    replaced: (count) => `已更改 ${String(count)} 处`,
    actions: '操作',
    findAction: '查找操作…',
    actionCount: (count) => `${String(count)} 项操作`,
  },
};
