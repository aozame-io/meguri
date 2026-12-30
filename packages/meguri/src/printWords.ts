/** The words of the window for printing. */
export type PrintWords = {
  /** The item of the menu, and the name of the window. The browser's window comes after it, which also makes a PDF. */
  print: string;
  paper: string;
  /** Each sheet as large as what is on it. */
  ownPaper: string;
  /** The one that is set for the page. */
  paperOfPage: string;
  /** One for each frame, as large as that. */
  paperOfFrames: string;
  paperTurned: string;
  turnedAuto: string;
  portrait: string;
  landscape: string;
  printSize: string;
  onOneSheet: string;
  acrossSheets: string;
  inPercent: string;
  sheetsAcross: string;
  percent: string;
  printPages: string;
  /** All but those that a slide shows. */
  pagesOfTalk: string;
  everyPage: string;
  thisPage: string;
  sheetCount: (count: number) => string;
  /** There would be more sheets than that. */
  tooManySheets: (most: number) => string;
  goPrint: string;
};

export const PRINT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PrintWords>> = {
  en: {
    print: 'Print or save as PDF…',
    paper: 'Paper',
    ownPaper: 'As large as the drawing',
    paperOfPage: 'As set for the page',
    paperOfFrames: 'One sheet for each frame',
    paperTurned: 'Orientation',
    turnedAuto: 'Automatic',
    portrait: 'Portrait',
    landscape: 'Landscape',
    printSize: 'Size',
    onOneSheet: 'Fit on one sheet',
    acrossSheets: 'Fit the width',
    inPercent: 'In percent',
    sheetsAcross: 'Sheets side by side',
    percent: 'Percent',
    printPages: 'Pages',
    pagesOfTalk: 'All but the diagrams on slides',
    everyPage: 'All pages',
    thisPage: 'This page',
    sheetCount: (count) => (count === 1 ? '1 sheet' : `${String(count)} sheets`),
    tooManySheets: (most) => `No more than ${String(most)} sheets can be printed at once.`,
    goPrint: 'Print…',
  },
  ja: {
    print: '印刷・PDF で保存…',
    paper: '用紙',
    ownPaper: '図と同じ大きさ',
    paperOfPage: 'ページの設定どおり',
    paperOfFrames: 'フレームごとに 1 枚',
    paperTurned: '向き',
    turnedAuto: '自動',
    portrait: '縦',
    landscape: '横',
    printSize: '大きさ',
    onOneSheet: '1 枚に収める',
    acrossSheets: '横幅に合わせる',
    inPercent: '倍率で決める',
    sheetsAcross: '横に並べる枚数',
    percent: '倍率',
    printPages: 'ページ',
    pagesOfTalk: 'スライドに載せた図のページは除く',
    everyPage: 'すべて',
    thisPage: 'このページだけ',
    sheetCount: (count) => `${String(count)} 枚`,
    tooManySheets: (most) => `一度に印刷できるのは ${String(most)} 枚までです。`,
    goPrint: '印刷…',
  },
  zh: {
    print: '打印或存为 PDF…',
    paper: '纸张',
    ownPaper: '与图一样大',
    paperOfPage: '按页面设置',
    paperOfFrames: '每个框架一张',
    paperTurned: '方向',
    turnedAuto: '自动',
    portrait: '纵向',
    landscape: '横向',
    printSize: '大小',
    onOneSheet: '缩放到一张纸',
    acrossSheets: '适合宽度',
    inPercent: '按比例',
    sheetsAcross: '横向张数',
    percent: '比例',
    printPages: '页面',
    pagesOfTalk: '不含幻灯片上已有的图',
    everyPage: '所有页面',
    thisPage: '仅此页',
    sheetCount: (count) => `${String(count)} 张`,
    tooManySheets: (most) => `一次最多打印 ${String(most)} 张。`,
    goPrint: '打印…',
  },
};
