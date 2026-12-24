/** What the search says when it puts other words in the place of those it has found. */
export type FindWords = {
  /** The button that shows the field for the other words. */
  replaceMode: string;
  replaceBy: string;
  replaceOne: string;
  replaceEvery: string;
  /** How many texts were changed. */
  replaced: (count: number) => string;
};

export const FIND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FindWords>> = {
  en: {
    replaceMode: 'Find and replace',
    replaceBy: 'Replace with',
    replaceOne: 'Replace',
    replaceEvery: 'Replace all',
    replaced: (count) => `${String(count)} changed`,
  },
  ja: {
    replaceMode: '文字を置き換える',
    replaceBy: '置き換え後の文字',
    replaceOne: '置き換え',
    replaceEvery: 'すべて置き換え',
    replaced: (count) => `${String(count)} 件を変更`,
  },
  zh: {
    replaceMode: '查找和替换',
    replaceBy: '替换为',
    replaceOne: '替换',
    replaceEvery: '全部替换',
    replaced: (count) => `已更改 ${String(count)} 处`,
  },
};
