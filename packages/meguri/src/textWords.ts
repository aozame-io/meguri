/** The words for how letters look. */
export type TextWords = {
  textColor: string;
  font: string;
  /** Kinds of fonts, of which the device takes its own. */
  fonts: { serif: string; monospace: string };
  fontSize: string;
  bold: string;
  italic: string;
  underline: string;
  strike: string;
  lineHeight: string;
  letterSpacing: string;
  /** The name of the buttons beside the field a text is typed in, for the letters chosen there. */
  letters: string;
  smaller: string;
  larger: string;
  /** Makes the letters look as the rest of the text. */
  plainLetters: string;
};

export const TEXT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', TextWords>> = {
  en: {
    textColor: 'Text color',
    font: 'Font',
    fonts: { serif: 'Serif', monospace: 'Monospaced' },
    fontSize: 'Text size',
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    lineHeight: 'Line height',
    letterSpacing: 'Letter spacing',
    letters: 'Chosen letters',
    smaller: 'Smaller letters',
    larger: 'Larger letters',
    plainLetters: 'As the rest of the text',
  },
  ja: {
    textColor: '文字の色',
    font: 'フォント',
    fonts: { serif: '明朝体', monospace: '等幅' },
    fontSize: '文字の大きさ',
    bold: '太字',
    italic: '斜体',
    underline: '下線',
    strike: '取り消し線',
    lineHeight: '行間',
    letterSpacing: '字間',
    letters: '選んだ文字',
    smaller: '文字を小さく',
    larger: '文字を大きく',
    plainLetters: 'ほかの文字と同じにする',
  },
  zh: {
    textColor: '文字颜色',
    font: '字体',
    fonts: { serif: '衬线', monospace: '等宽' },
    fontSize: '文字大小',
    bold: '粗体',
    italic: '斜体',
    underline: '下划线',
    strike: '删除线',
    lineHeight: '行高',
    letterSpacing: '字间距',
    letters: '选中的文字',
    smaller: '缩小文字',
    larger: '放大文字',
    plainLetters: '恢复成与其他文字相同',
  },
};
