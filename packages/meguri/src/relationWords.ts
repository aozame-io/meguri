/** The words of the panel where only tables are drawn: for a line between two, and for a table beside its column. */
export type RelationWords = {
  /** The part of the panel for a line between two tables. */
  dataRelation: string;
  relation: {
    /** The choice of the column that refers, by the name of its table. */
    column: (table: string) => string;
    count: string;
    counts: Readonly<Record<'many' | 'one', string>>;
    /** What that means for the two tables. */
    says: Readonly<Record<'many' | 'one', (parent: string, child: string) => string>>;
    needed: string;
    remove: string;
  };
  /** What stands beside a table while none of its columns is chosen, and what leads back from one without room for both. */
  chooseColumn: string;
  toTable: string;
};

export const RELATION_WORDS: Readonly<Record<'en' | 'ja' | 'zh', RelationWords>> = {
  en: {
    dataRelation: 'Relation',
    relation: {
      column: (table) => `Column in ${table}`,
      count: 'How many',
      counts: { many: 'One to many', one: 'One to one' },
      says: {
        many: (parent, child) => `One of ${parent} can have any number of ${child}.`,
        one: (parent, child) => `One of ${parent} has at most one of ${child}.`,
      },
      needed: 'Always refers to one (required)',
      remove: 'Delete the relation',
    },
    chooseColumn: 'Press a column to change it here.',
    toTable: 'Back to the table',
  },
  ja: {
    dataRelation: 'リレーション',
    relation: {
      column: (table) => `${table} の列`,
      count: 'つながり方',
      counts: { many: '1 対 多', one: '1 対 1' },
      says: {
        many: (parent, child) => `${parent} の 1 件に、${child} が何件でもつながります。`,
        one: (parent, child) => `${parent} の 1 件に、${child} は 1 件までつながります。`,
      },
      needed: '必ず参照先を選ぶ（必須）',
      remove: 'リレーションを削除',
    },
    chooseColumn: '列を押すと、ここで設定できます。',
    toTable: 'テーブルの設定に戻る',
  },
  zh: {
    dataRelation: '关系',
    relation: {
      column: (table) => `${table} 的列`,
      count: '对应方式',
      counts: { many: '一对多', one: '一对一' },
      says: {
        many: (parent, child) => `${parent} 的一行可以对应任意多行 ${child}。`,
        one: (parent, child) => `${parent} 的一行最多对应一行 ${child}。`,
      },
      needed: '必须引用一行（必填）',
      remove: '删除关系',
    },
    chooseColumn: '按下一列后，可以在这里设置。',
    toTable: '返回表的设置',
  },
};
