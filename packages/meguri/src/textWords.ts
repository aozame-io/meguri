/** The words for how letters look. */
import { LETTER_WORDS, type LetterWords } from './letterWords';
import type { TextPlace } from './textPlaceRows';

export type TextWords = LetterWords & {
  textColor: string;
  font: string;
  /** Kinds of fonts, of which the device takes its own. */
  fonts: { serif: string; monospace: string };
  fontSize: string;
  /** A font that is not in the list. */
  otherFont: string;
  fontFrom: string;
  fontPlaces: { device: string; google: string; web: string };
  fontName: string;
  fontAddress: string;
  useFont: string;
  fontRefused: string;
  /** The fonts of a drawing that come from another site. */
  webFonts: string;
  webFontsAsked: (hosts: string) => string;
  loadWebFonts: string;
  webFontsMissing: (names: string) => string;
  bold: string;
  italic: string;
  underline: string;
  strike: string;
  /** Dots or numbers before the lines. */
  lists: Readonly<Record<'dot' | 'number', string>>;
  /** The button for lines that reach from edge to edge. */
  justify: string;
  /** How the letters are shown. */
  letterCase: string;
  letterCases: Readonly<Record<'typed' | 'upper' | 'lower' | 'title', string>>;
  /** The kind of the line under the letters. */
  underlineAs: string;
  underlines: Readonly<Record<'plain' | 'double' | 'dotted' | 'dashed' | 'wavy', string>>;
  /** What happens to a text that its shape has no room for. */
  long: string;
  longs: Readonly<Record<'over' | 'shrink' | 'cut', string>>;
  /** With 0, as many as there is room for. */
  maxLines: string;
  paragraphGap: string;
  lineHeight: string;
  letterSpacing: string;
  /** Where the text of a shape stands. */
  textPlace: string;
  textPlaces: Readonly<Record<TextPlace, string>>;
  textRuns: string;
  textWays: Readonly<Record<'across' | 'up' | 'vertical-rl' | 'vertical-lr' | 'rtl', string>>;
  wraps: string;
  textBack: string;
  textEdge: string;
  /** The title of what is asked for seldom. */
  moreText: string;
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
    ...LETTER_WORDS.en,
    textColor: 'Text color',
    font: 'Font',
    fonts: { serif: 'Serif', monospace: 'Monospaced' },
    fontSize: 'Text size',
    otherFont: 'Another font…',
    fontFrom: 'Where it is',
    fontPlaces: { device: 'On this device', google: 'Google Fonts', web: 'At a web address' },
    fontName: 'Name of the font',
    fontAddress: 'Address of the font',
    useFont: 'Use this font',
    fontRefused: 'It takes a name, and an address that begins with https://.',
    webFonts: 'Fonts from the web',
    webFontsAsked: (hosts) =>
      `This drawing is written in fonts from ${hosts}. To load them, the browser asks that site.`,
    loadWebFonts: 'Load the fonts',
    webFontsMissing: (names) => `Could not be loaded: ${names}`,
    bold: 'Bold',
    italic: 'Italic',
    underline: 'Underline',
    strike: 'Strikethrough',
    lists: { dot: 'List with dots', number: 'List with numbers' },
    justify: 'Align both edges',
    letterCase: 'Case',
    letterCases: {
      typed: 'As typed',
      upper: 'All capitals',
      lower: 'All small letters',
      title: 'Capital first letters',
    },
    underlineAs: 'Kind of underline',
    underlines: {
      plain: 'Plain',
      double: 'Double',
      dotted: 'Dots',
      dashed: 'Dashes',
      wavy: 'Waves',
    },
    long: 'Without room',
    longs: { over: 'Stand over the edge', shrink: 'Smaller letters', cut: 'End with “…”' },
    maxLines: 'Most lines (0: any)',
    paragraphGap: 'Paragraph spacing',
    lineHeight: 'Line height',
    letterSpacing: 'Letter spacing',
    textPlace: 'Place of the text',
    textPlaces: {
      'above-left': 'Above on the left',
      above: 'Above',
      'above-right': 'Above on the right',
      left: 'On the left',
      on: 'On the shape',
      right: 'On the right',
      'below-left': 'Below on the left',
      below: 'Below',
      'below-right': 'Below on the right',
    },
    textRuns: 'Text direction',
    textWays: {
      across: 'Left to right',
      up: 'Upwards, on its side',
      'vertical-rl': 'Down, from the right',
      'vertical-lr': 'Down, from the left',
      rtl: 'Right to left',
    },
    wraps: 'Break long lines',
    textBack: 'Behind the text',
    textEdge: 'Frame of the text',
    moreText: 'More about the text',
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
    ...LETTER_WORDS.ja,
    textColor: '文字の色',
    font: 'フォント',
    fonts: { serif: '明朝体', monospace: '等幅' },
    fontSize: '文字の大きさ',
    otherFont: 'ほかのフォント…',
    fontFrom: 'フォントのある場所',
    fontPlaces: { device: 'この端末', google: 'Google Fonts', web: 'Web のアドレス' },
    fontName: 'フォントの名前',
    fontAddress: 'フォントのアドレス',
    useFont: 'このフォントを使う',
    fontRefused: '名前と、https:// で始まるアドレスを入れてください。',
    webFonts: 'Web のフォント',
    webFontsAsked: (hosts) =>
      `この図は ${hosts} のフォントを使っています。読み込むと、ブラウザーがそのサイトに接続します。`,
    loadWebFonts: 'フォントを読み込む',
    webFontsMissing: (names) => `読み込めませんでした: ${names}`,
    bold: '太字',
    italic: '斜体',
    underline: '下線',
    strike: '取り消し線',
    lists: { dot: '箇条書き', number: '番号付きの箇条書き' },
    justify: '両端そろえ',
    letterCase: '大文字と小文字',
    letterCases: {
      typed: '入力のまま',
      upper: 'すべて大文字',
      lower: 'すべて小文字',
      title: '単語の頭を大文字',
    },
    underlineAs: '下線の種類',
    underlines: { plain: 'ふつう', double: '二重', dotted: '点線', dashed: '破線', wavy: '波線' },
    long: '入りきらないとき',
    longs: { over: 'はみ出す', shrink: '文字を小さくする', cut: '「…」で切る' },
    maxLines: '最大の行数（0 は制限なし）',
    paragraphGap: '段落の間',
    lineHeight: '行間',
    letterSpacing: '字間',
    textPlace: '文字の位置',
    textPlaces: {
      'above-left': '左上',
      above: '上',
      'above-right': '右上',
      left: '左',
      on: '図形の中',
      right: '右',
      'below-left': '左下',
      below: '下',
      'below-right': '右下',
    },
    textRuns: '書く向き',
    textWays: {
      across: '横書き',
      up: '横倒しで下から上へ',
      'vertical-rl': '縦書き',
      'vertical-lr': '縦書き（左の行から）',
      rtl: '右から左へ',
    },
    wraps: '長い行を折り返す',
    textBack: '文字の背景',
    textEdge: '文字の枠線',
    moreText: '文字の細かい設定',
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
    ...LETTER_WORDS.zh,
    textColor: '文字颜色',
    font: '字体',
    fonts: { serif: '衬线', monospace: '等宽' },
    fontSize: '文字大小',
    otherFont: '其他字体…',
    fontFrom: '字体来源',
    fontPlaces: { device: '此设备', google: 'Google Fonts', web: '网址' },
    fontName: '字体名称',
    fontAddress: '字体的网址',
    useFont: '使用此字体',
    fontRefused: '请输入名称，以及以 https:// 开头的网址。',
    webFonts: '网络字体',
    webFontsAsked: (hosts) => `此图使用 ${hosts} 的字体。加载时，浏览器会连接该网站。`,
    loadWebFonts: '加载字体',
    webFontsMissing: (names) => `无法加载：${names}`,
    bold: '粗体',
    italic: '斜体',
    underline: '下划线',
    strike: '删除线',
    lists: { dot: '项目符号列表', number: '编号列表' },
    justify: '两端对齐',
    letterCase: '大小写',
    letterCases: {
      typed: '按输入显示',
      upper: '全部大写',
      lower: '全部小写',
      title: '首字母大写',
    },
    underlineAs: '下划线样式',
    underlines: { plain: '普通', double: '双线', dotted: '点线', dashed: '虚线', wavy: '波浪线' },
    long: '放不下时',
    longs: { over: '超出边缘', shrink: '缩小文字', cut: '以“…”结尾' },
    maxLines: '最多行数（0 为不限）',
    paragraphGap: '段落间距',
    lineHeight: '行高',
    letterSpacing: '字间距',
    textPlace: '文字位置',
    textPlaces: {
      'above-left': '左上方',
      above: '上方',
      'above-right': '右上方',
      left: '左侧',
      on: '图形内',
      right: '右侧',
      'below-left': '左下方',
      below: '下方',
      'below-right': '右下方',
    },
    textRuns: '书写方向',
    textWays: {
      across: '横排',
      up: '侧转，自下而上',
      'vertical-rl': '竖排',
      'vertical-lr': '竖排（从左行开始）',
      rtl: '从右到左',
    },
    wraps: '长行自动换行',
    textBack: '文字背景',
    textEdge: '文字边框',
    moreText: '更多文字设置',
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
