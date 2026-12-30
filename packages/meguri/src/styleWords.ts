/** What the panel says about styles, in each language. */
import type { Styled } from '@meguri-dev/core';

export type StyleWords = {
  styles: string;
  /** While there are none. */
  noStyles: string;
  /** The menu with the kinds that a new one can be of. */
  addStyle: string;
  styleOf: Readonly<Record<'color' | 'length' | 'words' | 'shown', string>>;
  /** The names that new ones begin with. */
  colorStyleName: (count: number) => string;
  textStyleName: (count: number) => string;
  lengthStyleName: (count: number) => string;
  wordStyleName: (count: number) => string;
  switchStyleName: (count: number) => string;
  /** Whether that is seen which goes by a style. */
  isShown: string;
  /** Another set of values for all styles, as for another language. */
  mode: string;
  /** How everything is without one. */
  noMode: string;
  modeName: (count: number) => string;
  /** The field for its name. */
  modeNamed: (name: string) => string;
  removeMode: (name: string) => string;
  modeHint: (name: string) => string;
  /** Of a frame, for all that lies in it. */
  frameMode: string;
  /** That of what the frame lies in. */
  modeAround: string;
  /** Its other color, on dark paper. */
  darkColor: string;
  removeStyle: (name: string) => string;
  /** The field for the name of a style. */
  styleName: (name: string) => string;
  /** The menu that makes a style of the look of the chosen thing. */
  makeStyle: string;
  /** The menu beside a number, while that goes by no style. */
  lengthFor: (field: string) => string;
  stylesFrom: Readonly<Record<keyof Styled, string>>;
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
    styleOf: { color: 'Color', length: 'Length', words: 'Words', shown: 'Shown or hidden' },
    colorStyleName: (count) => `Color ${String(count)}`,
    textStyleName: (count) => `Text ${String(count)}`,
    lengthStyleName: (count) => `Length ${String(count)}`,
    wordStyleName: (count) => `Words ${String(count)}`,
    switchStyleName: (count) => `Switch ${String(count)}`,
    isShown: 'Shown',
    mode: 'Mode',
    noMode: 'Standard',
    modeName: (count) => `Mode ${String(count)}`,
    modeNamed: (name) => `Name of the mode “${name}”`,
    removeMode: (name) => `Delete the mode “${name}”`,
    modeHint: (name) => `What you change here is for “${name}”.`,
    frameMode: 'Mode in here',
    modeAround: 'As around it',
    darkColor: 'In the dark theme',
    removeStyle: (name) => `Delete the style “${name}”`,
    styleName: (name) => `Name of the style “${name}”`,
    makeStyle: 'Make a style',
    lengthFor: (field) => `Length for “${field}”`,
    stylesFrom: {
      fill: 'Fill',
      stroke: 'Line',
      color: 'Text color',
      text: 'Text',
      gap: 'Gap',
      across: 'Padding, left and right',
      down: 'Padding, top and bottom',
      radius: 'Corner radius',
      width: 'Width',
      height: 'Height',
      strokeWidth: 'Line width',
      opacity: 'Opacity',
      words: 'Words',
      shown: 'Shown or hidden',
    },
    noStyle: 'None',
    usedColors: 'Colors in the selection',
    usedColor: (number, count) => `Color ${String(number)} (${String(count)}×)`,
  },
  ja: {
    styles: 'スタイル',
    noStyles: '色や文字、長さに名前を付けて使い回すと、あとからまとめて変えられます。',
    addStyle: 'スタイルを足す',
    styleOf: { color: '色', length: '長さ', words: '文章', shown: '出す・隠す' },
    colorStyleName: (count) => `色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    lengthStyleName: (count) => `長さ ${String(count)}`,
    wordStyleName: (count) => `文章 ${String(count)}`,
    switchStyleName: (count) => `切り替え ${String(count)}`,
    isShown: '出す',
    mode: 'モード',
    noMode: '標準',
    modeName: (count) => `モード ${String(count)}`,
    modeNamed: (name) => `モード「${name}」の名前`,
    removeMode: (name) => `モード「${name}」を削除`,
    modeHint: (name) => `ここで変えた値は「${name}」のものになります。`,
    frameMode: 'この中のモード',
    modeAround: '外側と同じ',
    darkColor: 'ダークテーマの色',
    removeStyle: (name) => `スタイル「${name}」を削除`,
    styleName: (name) => `スタイル「${name}」の名前`,
    makeStyle: 'スタイルを作る',
    lengthFor: (field) => `「${field}」の長さのスタイル`,
    stylesFrom: {
      fill: '塗り',
      stroke: '線',
      color: '文字の色',
      text: '文字',
      gap: '間隔',
      across: '左右の余白',
      down: '上下の余白',
      radius: '角の半径',
      width: '幅',
      height: '高さ',
      strokeWidth: '線の太さ',
      opacity: '不透明度',
      words: '文章',
      shown: '出す・隠す',
    },
    noStyle: 'なし',
    usedColors: '選んだ範囲の色',
    usedColor: (number, count) => `色 ${String(number)}（${String(count)} か所）`,
  },
  zh: {
    styles: '样式',
    noStyles: '为颜色、文字或长度命名并重复使用，以后就能一次全部修改。',
    addStyle: '添加样式',
    styleOf: { color: '颜色', length: '长度', words: '文案', shown: '显示或隐藏' },
    colorStyleName: (count) => `颜色 ${String(count)}`,
    textStyleName: (count) => `文字 ${String(count)}`,
    lengthStyleName: (count) => `长度 ${String(count)}`,
    wordStyleName: (count) => `文案 ${String(count)}`,
    switchStyleName: (count) => `开关 ${String(count)}`,
    isShown: '显示',
    mode: '模式',
    noMode: '标准',
    modeName: (count) => `模式 ${String(count)}`,
    modeNamed: (name) => `模式“${name}”的名称`,
    removeMode: (name) => `删除模式“${name}”`,
    modeHint: (name) => `在这里修改的值属于“${name}”。`,
    frameMode: '其中的模式',
    modeAround: '与外面相同',
    darkColor: '深色主题的颜色',
    removeStyle: (name) => `删除样式“${name}”`,
    styleName: (name) => `样式“${name}”的名称`,
    makeStyle: '创建样式',
    lengthFor: (field) => `“${field}”的长度样式`,
    stylesFrom: {
      fill: '填充',
      stroke: '线条',
      color: '文字颜色',
      text: '文字',
      gap: '间距',
      across: '左右边距',
      down: '上下边距',
      radius: '圆角半径',
      width: '宽度',
      height: '高度',
      strokeWidth: '线条粗细',
      opacity: '不透明度',
      words: '文案',
      shown: '显示或隐藏',
    },
    noStyle: '无',
    usedColors: '所选内容的颜色',
    usedColor: (number, count) => `颜色 ${String(number)}（${String(count)} 处）`,
  },
};
