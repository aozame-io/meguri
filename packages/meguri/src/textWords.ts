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
  /** Dots or numbers before the lines. */
  lists: Readonly<Record<'dot' | 'number', string>>;
  lineHeight: string;
  letterSpacing: string;
  /** How far the text stays from the edges of its shape. */
  textSides: string;
  textEnds: string;
  /** The name of the buttons beside the field a text is typed in, for the letters chosen there. */
  letters: string;
  smaller: string;
  larger: string;
  /** Makes the letters look as the rest of the text. */
  plainLetters: string;
  /** The buttons that write at a place of a line, and those places. */
  writeOnLine: string;
  lineSpots: Readonly<Record<'start' | 'middle' | 'end', string>>;
  /** What a text on a line is called, beside the own one of that. */
  lineText: string;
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
    lists: { dot: 'List with dots', number: 'List with numbers' },
    lineHeight: 'Line height',
    letterSpacing: 'Letter spacing',
    textSides: 'Room at the sides',
    textEnds: 'Room above and below',
    letters: 'Chosen letters',
    smaller: 'Smaller letters',
    larger: 'Larger letters',
    plainLetters: 'As the rest of the text',
    writeOnLine: 'Write on the line',
    lineSpots: { start: 'At the start', middle: 'In the middle', end: 'At the end' },
    lineText: 'Text on a line',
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
    lists: { dot: '箇条書き', number: '番号付きの箇条書き' },
    lineHeight: '行間',
    letterSpacing: '字間',
    textSides: '文字の左右の余白',
    textEnds: '文字の上下の余白',
    letters: '選んだ文字',
    smaller: '文字を小さく',
    larger: '文字を大きく',
    plainLetters: 'ほかの文字と同じにする',
    writeOnLine: '線に文字を書く',
    lineSpots: { start: '始点', middle: '中央', end: '終点' },
    lineText: '線の文字',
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
    lists: { dot: '项目符号列表', number: '编号列表' },
    lineHeight: '行高',
    letterSpacing: '字间距',
    textSides: '文字左右边距',
    textEnds: '文字上下边距',
    letters: '选中的文字',
    smaller: '缩小文字',
    larger: '放大文字',
    plainLetters: '恢复成与其他文字相同',
    writeOnLine: '在线上写文字',
    lineSpots: { start: '起点', middle: '中间', end: '终点' },
    lineText: '线上的文字',
  },
};
