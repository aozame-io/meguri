/** The words for the corners of a shape and for its shadow. */
export type EdgeWords = {
  cornerRadius: string;
  shadowColor: string;
  shadowOpacity: string;
  /** How far the shadow lies to the right of the shape, and below it. */
  shadowX: string;
  shadowY: string;
  shadowBlur: string;
};

export const EDGE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', EdgeWords>> = {
  en: {
    cornerRadius: 'Corner radius',
    shadowColor: 'Shadow color',
    shadowOpacity: 'Shadow opacity',
    shadowX: 'Shadow X',
    shadowY: 'Shadow Y',
    shadowBlur: 'Shadow blur',
  },
  ja: {
    cornerRadius: '角の半径',
    shadowColor: '影の色',
    shadowOpacity: '影の不透明度',
    shadowX: '影の X',
    shadowY: '影の Y',
    shadowBlur: '影のぼかし',
  },
  zh: {
    cornerRadius: '圆角半径',
    shadowColor: '阴影颜色',
    shadowOpacity: '阴影不透明度',
    shadowX: '阴影 X',
    shadowY: '阴影 Y',
    shadowBlur: '阴影模糊',
  },
};
