/** What the panel says about styles, in each language. */
type StylesFrom = 'fill' | 'stroke' | 'color' | 'text' | 'gap' | 'across' | 'down' | 'radius';
export type StyleWords = {
  styles: string;
  /** While there are none. */
  noStyles: string;
  /** The menu with the kinds that a new one can be of. */
  addStyle: string;
  styleOf: Readonly<Record<'color' | 'length', string>>;
  /** The names that new ones begin with. */
  colorStyleName: (count: number) => string;
  textStyleName: (count: number) => string;
  lengthStyleName: (count: number) => string;
  /** Its other color, on dark paper. */
  darkColor: string;
  removeStyle: (name: string) => string;
  /** The field for the name of a style. */
  styleName: (name: string) => string;
  /** The menu that makes a style of the look of the chosen thing. */
  makeStyle: string;
  stylesFrom: Readonly<Record<StylesFrom, string>>;
  noStyle: string;
  /** The colors of all that is chosen. */
  usedColors: string;
  /** One of them, counted from 1, and in how many places it is. */
  usedColor: (number: number, count: number) => string;
};

export const STYLE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', StyleWords>> = {
  en: {
    styles: 'Styles',
    noStyles:
      'Give a color, a text or a length a name, use it in many places, and change them all at once.',
    addStyle: 'Add a style',
    styleOf: { color: 'Color', length: 'Length' },
    colorStyleName: (count) => `Color ${String(count)}`,
    textStyleName: (count) => `Text ${String(count)}`,
    lengthStyleName: (count) => `Length ${String(count)}`,
    darkColor: 'In the dark theme',
    removeStyle: (name) => `Delete the style “${name}”`,
    styleName: (name) => `Name of the style “${name}”`,
    makeStyle: 'Make a style',
    stylesFrom: {
      fill: 'Fill',
      stroke: 'Line',
      color: 'Text color',
      text: 'Text',
      gap: 'Gap',
      across: 'Padding, left and right',
      down: 'Padding, top and bottom',
      radius: 'Corner radius',
    },
    noStyle: 'None',
    usedColors: 'Colors in the selection',
    usedColor: (number, count) => `Color ${String(number)} (${String(count)}×)`,
  },
  ja: {
    styles: 'スタイル',
    noStyles: '色や文字、長さに名前を付けて使い回すと、あとからまとめて変えられます。',
    addStyle: 'スタイルを足す',
    styleOf: { color: '色', length: '長さ' },
    colorStyleName: (count) => `色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    lengthStyleName: (count) => `長さ ${String(count)}`,
    darkColor: 'ダークテーマの色',
    removeStyle: (name) => `スタイル「${name}」を削除`,
    styleName: (name) => `スタイル「${name}」の名前`,
    makeStyle: 'スタイルを作る',
    stylesFrom: {
      fill: '塗り',
      stroke: '線',
      color: '文字の色',
      text: '文字',
      gap: '間隔',
      across: '左右の余白',
      down: '上下の余白',
      radius: '角の半径',
    },
    noStyle: 'なし',
    usedColors: '選んだ範囲の色',
    usedColor: (number, count) => `色 ${String(number)}（${String(count)} か所）`,
  },
  zh: {
    styles: '样式',
    noStyles: '为颜色、文字或长度命名并重复使用，以后就能一次全部修改。',
    addStyle: '添加样式',
    styleOf: { color: '颜色', length: '长度' },
    colorStyleName: (count) => `颜色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    lengthStyleName: (count) => `长度 ${String(count)}`,
    darkColor: '深色主题的颜色',
    removeStyle: (name) => `删除样式“${name}”`,
    styleName: (name) => `样式“${name}”的名称`,
    makeStyle: '创建样式',
    stylesFrom: {
      fill: '填充',
      stroke: '线条',
      color: '文字颜色',
      text: '文字',
      gap: '间距',
      across: '左右边距',
      down: '上下边距',
      radius: '圆角半径',
    },
    noStyle: '无',
    usedColors: '所选内容的颜色',
    usedColor: (number, count) => `颜色 ${String(number)}（${String(count)} 处）`,
  },
};
