/** The words for the way through the screens of an app, in each language. */
export type FlowWords = {
  /** What a line says: what is done on the screen, and in which case it leads this way. */
  saysDoes: string;
  saysWhen: string;
  /** The screens that no way leads to, and those that nothing leads on from. */
  looseScreens: string;
  unreached: (name: string) => string;
  lastScreen: (name: string) => string;
};

export const FLOW_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FlowWords>> = {
  en: {
    saysDoes: 'What is done',
    saysWhen: 'Only when',
    looseScreens: 'Check the ways through',
    unreached: (name) => `“${name}”: no way leads here`,
    lastScreen: (name) => `“${name}”: nothing leads on`,
  },
  ja: {
    saysDoes: 'すること',
    saysWhen: 'どんなとき',
    looseScreens: 'つながりの確認',
    unreached: (name) => `「${name}」にたどり着く線がない`,
    lastScreen: (name) => `「${name}」から進む先がない`,
  },
  zh: {
    saysDoes: '操作',
    saysWhen: '在什么情况下',
    looseScreens: '检查页面连接',
    unreached: (name) => `没有线通向“${name}”`,
    lastScreen: (name) => `“${name}”没有后续页面`,
  },
};
