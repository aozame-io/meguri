/** What stands in a document that is made of a drawing, in each language. A document keeps the language that it began in. */
import type { SheetTitles } from '../database/tableSheet';
import type { Language } from '../templates/template';
import type { CueName } from '../trigger';

export const DOCUMENT_KINDS = ['design', 'decisions', 'screens'] as const;
/** `design`: the pictures with what they say. `decisions`: what was decided and why. `screens`: all screens and where they lead. */
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export type Words = {
  /** The heading at the top, with the name of the drawing. */
  readonly titles: Readonly<Record<DocumentKind, (name: string) => string>>;
  readonly purpose: string;
  /** What a person or an AI is asked to write, in places that the drawing knows nothing of. */
  readonly asks: Readonly<Record<'purpose' | 'page' | 'screen' | 'decision', string>>;
  /** Below the heading of what is in the drawing no more. */
  readonly gone: string;
  readonly table: SheetTitles;
  readonly links: Readonly<Record<'from' | 'to' | 'what', string>>;
  readonly screens: Readonly<Record<'screen' | 'comesFrom' | 'leadsTo', string>>;
  readonly moves: Readonly<Record<'at' | 'cue' | 'when' | 'to' | 'back' | 'whole', string>>;
  /** A screen that nothing begins at. */
  readonly noMoves: string;
  readonly press: string;
  readonly cues: Readonly<Record<Exclude<CueName, 'key' | 'wait'>, string>>;
  readonly key: (key: string) => string;
  readonly wait: (seconds: number) => string;
  readonly decisions: string;
  readonly open: string;
  readonly about: string;
  readonly date: string;
  readonly by: string;
  readonly reason: string;
  readonly objections: string;
  readonly talk: string;
  readonly colon: string;
  /** What is around the name of a thing. */
  readonly quote: (name: string) => string;
  /** Days are counted where the language is spoken, so that a document is the same on every computer. */
  readonly zone: string;
};

export const PART_WORDS: Readonly<Record<Language, Words>> = {
  en: {
    titles: {
      design: (name) => `${name}: design`,
      decisions: (name) => `${name}: decisions`,
      screens: (name) => `${name}: screens`,
    },
    purpose: 'Purpose and scope',
    asks: {
      purpose: 'What this is for, what it does, and what it does not do',
      page: 'What to know of this diagram: why it is like this, what happens when something fails',
      screen: 'What holds on this screen: rules for what is typed, what is shown when it fails',
      decision: 'The other ways there were, and why they were not taken',
    },
    gone: 'This is not in the drawing any more.',
    table: {
      column: 'Column',
      type: 'Type',
      key: 'Key',
      needed: 'Required',
      standard: 'Default',
      refersTo: 'Refers to',
      note: 'Description',
      yes: 'Yes',
    },
    links: { from: 'From', to: 'To', what: 'What' },
    screens: { screen: 'Screen', comesFrom: 'Comes from', leadsTo: 'Leads to' },
    moves: {
      at: 'Where',
      cue: 'How',
      when: 'Only when',
      to: 'Leads to',
      back: 'The screen before',
      whole: 'The whole screen',
    },
    noMoves: 'Nothing leads on from here.',
    press: 'Press',
    cues: {
      hover: 'While the pointer is over it',
      enter: 'When the pointer comes',
      leave: 'When the pointer goes',
      hold: 'While it is pressed',
      down: 'When the button goes down',
      up: 'When the button goes up',
      drag: 'Drag',
      moment: 'At a time of the video',
      end: 'At the end of the video',
    },
    key: (key) => `Key ${key}`,
    wait: (seconds) => `After ${String(seconds)} s`,
    decisions: 'Decisions',
    open: 'Not decided yet',
    about: 'About',
    date: 'Date',
    by: 'By',
    reason: 'Decision and reason',
    objections: 'Objections',
    talk: 'What else was said',
    colon: ': ',
    quote: (name) => `“${name}”`,
    zone: 'UTC',
  },
  ja: {
    titles: {
      design: (name) => `${name} 設計書`,
      decisions: (name) => `${name} 決めたことの記録`,
      screens: (name) => `${name} 画面の一覧と遷移`,
    },
    purpose: '目的と範囲',
    asks: {
      purpose: 'ここに、何のためのものか、やること、やらないことを書く',
      page: 'ここに、この図の補足を書く（この形にした理由、失敗したときの動きなど）',
      screen: 'ここに、この画面の決まりを書く（入力の条件、エラーのときの表示など）',
      decision: 'ここに、ほかの案と、それを選ばなかった理由を書く',
    },
    gone: 'いまの図にはありません。',
    table: {
      column: '列',
      type: '型',
      key: 'キー',
      needed: '必須',
      standard: '初期値',
      refersTo: '参照先',
      note: '説明',
      yes: '○',
    },
    links: { from: 'どこから', to: 'どこへ', what: '内容' },
    screens: { screen: '画面', comesFrom: '来る元', leadsTo: '行き先' },
    moves: {
      at: '場所',
      cue: '操作',
      when: '条件',
      to: '行き先',
      back: '前の画面',
      whole: '画面全体',
    },
    noMoves: 'ここから先へ進む操作はありません。',
    press: '押す',
    cues: {
      hover: 'ポインターを乗せている間',
      enter: 'ポインターが入ったとき',
      leave: 'ポインターが出たとき',
      hold: '押している間',
      down: 'ボタンを押し下げたとき',
      up: 'ボタンを離したとき',
      drag: 'ドラッグ',
      moment: '動画の決まった時間',
      end: '動画の終わり',
    },
    key: (key) => `${key} キー`,
    wait: (seconds) => `${String(seconds)} 秒後`,
    decisions: '決めたこと',
    open: 'まだ決まっていないこと',
    about: '対象',
    date: '日付',
    by: '決めた人',
    reason: '決定と理由',
    objections: '反対意見',
    talk: 'ほかの発言',
    colon: ': ',
    quote: (name) => `「${name}」`,
    zone: 'Asia/Tokyo',
  },
  zh: {
    titles: {
      design: (name) => `${name} 设计文档`,
      decisions: (name) => `${name} 决定记录`,
      screens: (name) => `${name} 界面一览与跳转`,
    },
    purpose: '目的与范围',
    asks: {
      purpose: '在此说明用途、要做的事和不做的事',
      page: '在此补充说明此图（为何如此设计、失败时的处理等）',
      screen: '在此说明此界面的规则（输入条件、出错时的显示等）',
      decision: '在此说明其他方案以及未采用的理由',
    },
    gone: '当前的图中已没有此内容。',
    table: {
      column: '列',
      type: '类型',
      key: '键',
      needed: '必填',
      standard: '默认值',
      refersTo: '引用',
      note: '说明',
      yes: '是',
    },
    links: { from: '从', to: '到', what: '内容' },
    screens: { screen: '界面', comesFrom: '来自', leadsTo: '前往' },
    moves: {
      at: '位置',
      cue: '操作',
      when: '条件',
      to: '前往',
      back: '上一个界面',
      whole: '整个界面',
    },
    noMoves: '此界面没有可继续前往的操作。',
    press: '按下',
    cues: {
      hover: '指针停留期间',
      enter: '指针进入时',
      leave: '指针离开时',
      hold: '按住期间',
      down: '按下按钮时',
      up: '松开按钮时',
      drag: '拖动',
      moment: '视频的指定时间',
      end: '视频结束时',
    },
    key: (key) => `${key} 键`,
    wait: (seconds) => `${String(seconds)} 秒后`,
    decisions: '已决定的事项',
    open: '尚未决定的事项',
    about: '对象',
    date: '日期',
    by: '决定人',
    reason: '决定与理由',
    objections: '反对意见',
    talk: '其他发言',
    colon: '：',
    quote: (name) => `“${name}”`,
    zone: 'Asia/Shanghai',
  },
};
