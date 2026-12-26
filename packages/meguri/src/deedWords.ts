import type { Check, Deed } from '@meguri-dev/core';

/** What the panel says of what a shape does while the screens are tried, and when, in each language. */
export type DeedWords = {
  /** With no deed yet. */
  noDeeds: string;
  addDeed: string;
  /** The screen that a press leads to, and none. */
  leads: string;
  leadsNowhere: string;
  /** For a screen that is one to begin with. */
  starts: string;
  /** One of them, counted from 1. */
  deedNumber: (number: number) => string;
  removeDeed: (number: number) => string;
  deed: string;
  deeds: Readonly<Record<Deed['does'], string>>;
  /** The style that gets another value, and what that is. */
  deedStyle: string;
  deedTo: string;
  deedBy: string;
  deedOn: string;
  deedOff: string;
  /** What a style has to be for it. */
  check: string;
  /** Where a condition comes from, while there is nothing it could ask about. */
  checkNeeds: string;
  noCheck: string;
  checkHow: string;
  checks: Readonly<Record<Check['how'], string>>;
  checkThan: string;
};

export const DEED_WORDS: Readonly<Record<'en' | 'ja' | 'zh', DeedWords>> = {
  en: {
    noDeeds: 'The plus sign adds more: going back, or changing a style.',
    leads: 'A press leads to',
    leadsNowhere: 'None',
    starts: 'One to begin with',
    addDeed: 'Add something that it does',
    deedNumber: (number) => `Does ${String(number)}`,
    removeDeed: (number) => `Remove what it does ${String(number)}`,
    deed: 'Does',
    deeds: {
      back: 'Goes back to the last screen',
      set: 'Gives a style a value',
      add: 'Adds to a number (a length)',
      turn: 'Shows or hides, in turn',
      mode: 'Changes the mode',
    },
    deedStyle: 'Style',
    deedTo: 'Value',
    deedBy: 'By',
    deedOn: 'Shown',
    deedOff: 'Hidden',
    check: 'Only if',
    checkNeeds: 'For a condition, first choose nothing and add a value under “Styles”.',
    noCheck: 'Always',
    checkHow: 'How',
    checks: { is: 'Is', isNot: 'Is not', more: 'Is more than', less: 'Is less than' },
    checkThan: 'This value',
  },
  ja: {
    noDeeds: '＋ で、前の画面に戻ることや、スタイルの値を変えることも足せます。',
    leads: '押すと進む画面',
    leadsNowhere: 'なし',
    starts: '始まりの画面にする',
    addDeed: 'することを足す',
    deedNumber: (number) => `すること ${String(number)}`,
    removeDeed: (number) => `すること ${String(number)} を削除`,
    deed: 'すること',
    deeds: {
      back: '前の画面に戻る',
      set: 'スタイルの値を変える',
      add: '数（長さ）に足す',
      turn: '出す・隠すを切り替える',
      mode: 'モードを変える',
    },
    deedStyle: 'スタイル',
    deedTo: '値',
    deedBy: '足す数',
    deedOn: '出す',
    deedOff: '隠す',
    check: '条件',
    checkNeeds: '条件を付けるには、先に、何も選ばずに「スタイル」で値を作ります。',
    noCheck: 'いつでも',
    checkHow: '比べ方',
    checks: {
      is: '同じとき',
      isNot: '違うとき',
      more: 'より大きいとき',
      less: 'より小さいとき',
    },
    checkThan: '比べる値',
  },
  zh: {
    noDeeds: '用 ＋ 还可以添加返回上一页面，或更改样式的值。',
    leads: '点按后前往',
    leadsNowhere: '无',
    starts: '设为起始页面',
    addDeed: '添加动作',
    deedNumber: (number) => `动作 ${String(number)}`,
    removeDeed: (number) => `删除动作 ${String(number)}`,
    deed: '动作',
    deeds: {
      back: '返回上一页面',
      set: '更改样式的值',
      add: '增加数值（长度）',
      turn: '切换显示和隐藏',
      mode: '更改模式',
    },
    deedStyle: '样式',
    deedTo: '值',
    deedBy: '增加的数',
    deedOn: '显示',
    deedOff: '隐藏',
    check: '条件',
    checkNeeds: '要设置条件，请先取消选择，在“样式”中添加一个值。',
    noCheck: '始终',
    checkHow: '比较方式',
    checks: { is: '等于', isNot: '不等于', more: '大于', less: '小于' },
    checkThan: '比较的值',
  },
};
