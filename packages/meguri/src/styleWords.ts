/** What the panel says about styles, in each language. */
type StylesFrom = 'fill' | 'stroke' | 'color' | 'text';
export type StyleWords = {
  styles: string;
  /** While there are none. */
  noStyles: string;
  addColorStyle: string;
  /** The names that new ones begin with. */
  colorStyleName: (count: number) => string;
  textStyleName: (count: number) => string;
  /** Its other color, on dark paper. */
  darkColor: string;
  removeStyle: (name: string) => string;
  /** The field for the name of a style. */
  styleName: (name: string) => string;
  /** The menu that makes a style of the look of the chosen thing. */
  makeStyle: string;
  stylesFrom: Readonly<Record<StylesFrom, string>>;
  noStyle: string;
};

export const STYLE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', StyleWords>> = {
  en: {
    styles: 'Styles',
    noStyles: 'Give a color or a text a name, use it in many places, and change them all at once.',
    addColorStyle: 'Add a color style',
    colorStyleName: (count) => `Color ${String(count)}`,
    textStyleName: (count) => `Text ${String(count)}`,
    darkColor: 'In the dark theme',
    removeStyle: (name) => `Delete the style “${name}”`,
    styleName: (name) => `Name of the style “${name}”`,
    makeStyle: 'Make a style',
    stylesFrom: { fill: 'Fill', stroke: 'Line', color: 'Text color', text: 'Text' },
    noStyle: 'None',
  },
  ja: {
    styles: 'スタイル',
    noStyles: '色や文字に名前を付けて使い回すと、あとからまとめて変えられます。',
    addColorStyle: '色のスタイルを足す',
    colorStyleName: (count) => `色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    darkColor: 'ダークテーマの色',
    removeStyle: (name) => `スタイル「${name}」を削除`,
    styleName: (name) => `スタイル「${name}」の名前`,
    makeStyle: 'スタイルを作る',
    stylesFrom: { fill: '塗り', stroke: '線', color: '文字の色', text: '文字' },
    noStyle: 'なし',
  },
  zh: {
    styles: '样式',
    noStyles: '为颜色或文字命名并重复使用，以后就能一次全部修改。',
    addColorStyle: '添加颜色样式',
    colorStyleName: (count) => `颜色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    darkColor: '深色主题的颜色',
    removeStyle: (name) => `删除样式“${name}”`,
    styleName: (name) => `样式“${name}”的名称`,
    makeStyle: '创建样式',
    stylesFrom: { fill: '填充', stroke: '线条', color: '文字颜色', text: '文字' },
    noStyle: '无',
  },
};
