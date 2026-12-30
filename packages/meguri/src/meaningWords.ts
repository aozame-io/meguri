/** The words for giving boxes and lines that were drawn freely a meaning, and for taking it away. */
export type MeaningWords = {
  /** The part of the format panel. */
  meaning: string;
  makeMeant: Readonly<Record<'tables' | 'relations', string>>;
  turnRelation: string;
  freeMeaning: string;
};

export const MEANING_WORDS: Readonly<Record<'en' | 'ja' | 'zh', MeaningWords>> = {
  en: {
    meaning: 'Meaning',
    makeMeant: { tables: 'Make a database table', relations: 'Make a relation of tables' },
    turnRelation: 'Refer the other way',
    freeMeaning: 'Back to a free drawing',
  },
  ja: {
    meaning: '意味',
    makeMeant: { tables: 'テーブルにする', relations: 'リレーションにする' },
    turnRelation: '参照の向きを逆にする',
    freeMeaning: '自由な図形に戻す',
  },
  zh: {
    meaning: '含义',
    makeMeant: { tables: '转为数据库表', relations: '转为表的关系' },
    turnRelation: '反转引用方向',
    freeMeaning: '恢复为自由图形',
  },
};
