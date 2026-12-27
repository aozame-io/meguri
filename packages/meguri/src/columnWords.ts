/** The types and default values that a column can have, and their words in each language. */

/** The types to choose from, by their words in SQL. */
export const TYPES = [
  'int',
  'bigint',
  'decimal',
  'varchar',
  'text',
  'boolean',
  'date',
  'timestamp',
  'uuid',
  'json',
] as const;
type TypeName = (typeof TYPES)[number];
export type ColumnWords = {
  /** What the types are for. Those that are not here are shown as they are written. */
  dataTypes: Readonly<Record<TypeName, string>>;
  /** How many letters there may be. */
  dataLength: string;
  /** The values that a column can have by itself. */
  dataStandards: Readonly<
    Record<'' | 'AUTO_INCREMENT' | 'CURRENT_DATE' | 'CURRENT_TIMESTAMP' | 'true' | 'false', string>
  >;
};

export const COLUMN_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ColumnWords>> = {
  en: {
    dataTypes: {
      int: 'Whole number (int)',
      bigint: 'Large whole number (bigint)',
      decimal: 'Number with decimals (decimal)',
      varchar: 'Short text (varchar)',
      text: 'Long text (text)',
      boolean: 'Yes or no (boolean)',
      date: 'Date (date)',
      timestamp: 'Date and time (timestamp)',
      uuid: 'UUID (uuid)',
      json: 'JSON (json)',
    },
    dataLength: 'Most letters',
    dataStandards: {
      '': 'None',
      AUTO_INCREMENT: 'Counts up by itself',
      CURRENT_DATE: 'The day of today',
      CURRENT_TIMESTAMP: 'The time of now',
      true: 'Yes',
      false: 'No',
    },
  },
  ja: {
    dataTypes: {
      int: '整数（int）',
      bigint: '大きい整数（bigint）',
      decimal: '小数（decimal）',
      varchar: '短い文字（varchar）',
      text: '長い文字（text）',
      boolean: 'はい・いいえ（boolean）',
      date: '日付（date）',
      timestamp: '日時（timestamp）',
      uuid: 'UUID（uuid）',
      json: 'JSON（json）',
    },
    dataLength: '最大の文字数',
    dataStandards: {
      '': 'なし',
      AUTO_INCREMENT: '自動で番号を付ける',
      CURRENT_DATE: '今日の日付',
      CURRENT_TIMESTAMP: 'いまの日時',
      true: 'はい',
      false: 'いいえ',
    },
  },
  zh: {
    dataTypes: {
      int: '整数（int）',
      bigint: '大整数（bigint）',
      decimal: '小数（decimal）',
      varchar: '短文本（varchar）',
      text: '长文本（text）',
      boolean: '是/否（boolean）',
      date: '日期（date）',
      timestamp: '日期和时间（timestamp）',
      uuid: 'UUID（uuid）',
      json: 'JSON（json）',
    },
    dataLength: '最大字符数',
    dataStandards: {
      '': '无',
      AUTO_INCREMENT: '自动编号',
      CURRENT_DATE: '今天的日期',
      CURRENT_TIMESTAMP: '当前时间',
      true: '是',
      false: '否',
    },
  },
};
