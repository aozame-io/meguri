import type { Check, Deed, FilmAct } from '@meguri-dev/core';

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
  /** What is done with a video, by how much, and with which one. */
  filmAct: string;
  filmActs: Readonly<Record<FilmAct['how'], string>>;
  filmBy: string;
  film: string;
  filmAll: string;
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
      film: 'Controls a video',
    },
    deedStyle: 'Style',
    deedTo: 'Value',
    deedBy: 'By',
    deedOn: 'Shown',
    deedOff: 'Hidden',
    filmAct: 'Video',
    filmActs: {
      playOrPause: 'Play or pause, in turn',
      play: 'Play',
      pause: 'Pause',
      muteOrNot: 'Sound on or off, in turn',
      mute: 'Sound off',
      unmute: 'Sound on',
      to: 'Go to a time',
      by: 'Skip on, or back',
    },
    filmBy: 'By (less than 0: back)',
    film: 'Which one',
    filmAll: 'All on the screen',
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
      film: '動画を動かす・止める',
    },
    deedStyle: 'スタイル',
    deedTo: '値',
    deedBy: '足す数',
    deedOn: '出す',
    deedOff: '隠す',
    filmAct: '動画',
    filmActs: {
      playOrPause: '再生と停止を切り替える',
      play: '再生する',
      pause: '止める',
      muteOrNot: '音を出す・消すを切り替える',
      mute: '音を消す',
      unmute: '音を出す',
      to: '決めた時刻へ移る',
      by: '先へ進める・戻す',
    },
    filmBy: '進める長さ（マイナスで戻る）',
    film: 'どの動画',
    filmAll: '画面の動画すべて',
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
      film: '控制视频',
    },
    deedStyle: '样式',
    deedTo: '值',
    deedBy: '增加的数',
    deedOn: '显示',
    deedOff: '隐藏',
    filmAct: '视频',
    filmActs: {
      playOrPause: '切换播放和暂停',
      play: '播放',
      pause: '暂停',
      muteOrNot: '切换声音开关',
      mute: '关闭声音',
      unmute: '打开声音',
      to: '跳到指定时间',
      by: '快进或后退',
    },
    filmBy: '跳过的长度（负数为后退）',
    film: '哪个视频',
    filmAll: '页面上的所有视频',
    check: '条件',
    checkNeeds: '要设置条件，请先取消选择，在“样式”中添加一个值。',
    noCheck: '始终',
    checkHow: '比较方式',
    checks: { is: '等于', isNot: '不等于', more: '大于', less: '小于' },
    checkThan: '比较的值',
  },
};
