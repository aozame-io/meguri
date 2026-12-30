/** The words for the finer looks of letters. */
export const LETTER_FORMS = ['tnum', 'onum', 'zero', 'frac', 'smcp', 'palt', '-liga'] as const;
export const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
export type LetterWords = {
  letterWeight: string;
  firstIndent: string;
  evenLines: string;
  trimText: string;
  underlineThick: string;
  underlineBelow: string;
  underlineColor: string;
  letterForms: string;
  moreForms: string;
  fontAxes: string;
  letterWeights: Readonly<Record<(typeof WEIGHTS)[number], string>>;
  /** By the names that fonts have for them. */
  formNames: Readonly<Record<(typeof LETTER_FORMS)[number], string>>;
};
export const LETTER_WORDS: Readonly<Record<'en' | 'ja' | 'zh', LetterWords>> = {
  en: {
    letterWeight: 'Weight',
    firstIndent: 'Indent of paragraphs',
    evenLines: 'Lines of like length',
    trimText: 'No room above and below',
    underlineThick: 'Underline thickness',
    underlineBelow: 'Underline distance',
    underlineColor: 'Underline color',
    letterForms: 'Forms of the letters',
    moreForms: 'Other forms',
    fontAxes: 'Axes of the font',
    letterWeights: {
      100: 'Thin',
      200: 'Extra light',
      300: 'Light',
      400: 'As usual',
      500: 'Medium',
      600: 'Half bold',
      700: 'Bold',
      800: 'Extra bold',
      900: 'Black',
    },
    formNames: {
      tnum: 'Figures of one width',
      onum: 'Old figures',
      zero: 'Zero with a slash',
      frac: 'Fractions',
      smcp: 'Small capitals',
      palt: 'Closer Japanese letters',
      '-liga': 'No joined letters',
    },
  },
  ja: {
    letterWeight: '太さ',
    firstIndent: '段落の字下げ',
    evenLines: '行の長さをそろえる',
    trimText: '上下の余白を詰める',
    underlineThick: '下線の太さ',
    underlineBelow: '下線までの間',
    underlineColor: '下線の色',
    letterForms: '字の形',
    moreForms: 'ほかの字の形',
    fontAxes: '書体の軸',
    letterWeights: {
      100: 'とても細い',
      200: 'かなり細い',
      300: '細い',
      400: 'ふつう',
      500: '少し太い',
      600: 'やや太い',
      700: '太い',
      800: 'かなり太い',
      900: 'とても太い',
    },
    formNames: {
      tnum: '数字の幅をそろえる',
      onum: '昔ふうの数字',
      zero: '斜線入りのゼロ',
      frac: '分数にする',
      smcp: '小さい大文字',
      palt: 'かなを詰める',
      '-liga': '合字にしない',
    },
  },
  zh: {
    letterWeight: '字重',
    firstIndent: '首行缩进',
    evenLines: '各行长度均衡',
    trimText: '去除上下空白',
    underlineThick: '下划线粗细',
    underlineBelow: '下划线距离',
    underlineColor: '下划线颜色',
    letterForms: '字形',
    moreForms: '其他字形',
    fontAxes: '字体轴',
    letterWeights: {
      100: '极细',
      200: '特细',
      300: '细',
      400: '常规',
      500: '中等',
      600: '半粗',
      700: '粗',
      800: '特粗',
      900: '黑',
    },
    formNames: {
      tnum: '等宽数字',
      onum: '旧式数字',
      zero: '带斜线的零',
      frac: '分数',
      smcp: '小型大写字母',
      palt: '紧排假名',
      '-liga': '不使用连字',
    },
  },
};
