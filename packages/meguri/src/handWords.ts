/** What the editor says about notes, distances and what is ready for whoever builds a drawing, and about what has changed. */
import type { Change, ColorWay, Difference, Tell } from '@meguri-dev/core/internal';

export type HandWords = {
  /** The title over the mark and the note of a shape. */
  toBuild: string;
  isReady: string;
  /** The title of the list of those that are. */
  readyShapes: string;
  note: string;
  noteHint: string;
  /** What the note shows of the look. */
  noteShows: string;
  tells: Readonly<Record<Tell, string>>;
  keepMeasure: string;
  colorsAs: string;
  colorWays: Readonly<Record<ColorWay, string>>;
  compare: string;
  compareHint: string;
  compareWith: string;
  endCompare: string;
  noChanges: string;
  /** The button that makes one change what it was before. */
  takeBack: string;
  /** The same, where little fits. */
  putBack: string;
  changeCount: (count: number) => string;
  moreChanges: (count: number) => string;
  changeKinds: Readonly<Record<Change['kind'], string>>;
  differences: Readonly<Record<Difference, string>>;
  /** Over the lines of the CSS that were there and that are there now. */
  cssBefore: string;
  cssNow: string;
};

const COLOR_NAMES: HandWords['colorWays'] = { hex: '#', rgb: 'RGB', hsl: 'HSL', oklch: 'OKLCH' };

export const HAND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', HandWords>> = {
  en: {
    toBuild: 'For whoever builds it',
    isReady: 'Ready to build',
    readyShapes: 'Ready to build',
    note: 'Note',
    noteHint:
      'A press on its sign on the shape shows it. While this panel is open, all of them are seen.',
    noteShows: 'The note also shows',
    tells: {
      size: 'Size',
      fill: 'Fill',
      stroke: 'Border',
      corners: 'Corners',
      text: 'Text',
      layout: 'Auto layout',
    },
    keepMeasure: 'Keep on the drawing',
    colorsAs: 'Colors',
    colorWays: COLOR_NAMES,
    compare: 'What has changed',
    compareHint: 'Choose an earlier file of this drawing to see what is not the same.',
    compareWith: 'Compare with a file…',
    endCompare: 'Stop comparing',
    takeBack: 'Put this back',
    putBack: 'Put back',
    noChanges: 'Nothing has changed.',
    changeCount: (count) => (count === 1 ? '1 change' : `${String(count)} changes`),
    moreChanges: (count) => `and ${String(count)} more`,
    changeKinds: { new: 'New', gone: 'Gone', changed: 'Changed' },
    differences: {
      place: 'place',
      size: 'size',
      look: 'look',
      text: 'text',
      ends: 'what it joins',
      more: 'settings',
    },
    cssBefore: 'CSS before',
    cssNow: 'CSS now',
  },
  ja: {
    toBuild: '作る人へ',
    isReady: '作ってよい',
    readyShapes: '作ってよいもの',
    note: '注記',
    noteHint: '図形に付く印を押すと読めます。この欄を開いている間は、全部が図形の横に出ます。',
    noteShows: '注記に出す見た目',
    tells: {
      size: '大きさ',
      fill: '塗り',
      stroke: '枠線',
      corners: '角',
      text: '文字',
      layout: '自動レイアウト',
    },
    keepMeasure: '図の上に残す',
    colorsAs: '色の書き方',
    colorWays: COLOR_NAMES,
    compare: '変わった所',
    compareHint: 'この図の前のファイルを選ぶと、違う所が出ます。',
    compareWith: 'ファイルと比べる…',
    endCompare: '比べるのをやめる',
    takeBack: 'これを元に戻す',
    putBack: '戻す',
    noChanges: '変わった所はありません。',
    changeCount: (count) => `${String(count)} か所`,
    moreChanges: (count) => `ほか ${String(count)} か所`,
    changeKinds: { new: '追加', gone: '削除', changed: '変更' },
    differences: {
      place: '位置',
      size: '大きさ',
      look: '見た目',
      text: '文字',
      ends: 'つなぐ先',
      more: '設定',
    },
    cssBefore: '前の CSS',
    cssNow: '今の CSS',
  },
  zh: {
    toBuild: '给开发者',
    isReady: '可以开发',
    readyShapes: '可以开发的图形',
    note: '注释',
    noteHint: '点击图形上的标记即可阅读。打开此面板时，全部显示在图形旁边。',
    noteShows: '注释中显示的外观',
    tells: {
      size: '大小',
      fill: '填充',
      stroke: '边框',
      corners: '圆角',
      text: '文字',
      layout: '自动布局',
    },
    keepMeasure: '保留在图上',
    colorsAs: '颜色写法',
    colorWays: COLOR_NAMES,
    compare: '更改之处',
    compareHint: '选择此图以前的文件，即可查看不同之处。',
    compareWith: '与文件比较…',
    endCompare: '停止比较',
    takeBack: '恢复此项',
    putBack: '恢复',
    noChanges: '没有更改。',
    changeCount: (count) => `${String(count)} 处更改`,
    moreChanges: (count) => `另有 ${String(count)} 处`,
    changeKinds: { new: '新增', gone: '删除', changed: '更改' },
    differences: {
      place: '位置',
      size: '大小',
      look: '外观',
      text: '文字',
      ends: '连接对象',
      more: '设置',
    },
    cssBefore: '以前的 CSS',
    cssNow: '现在的 CSS',
  },
};
