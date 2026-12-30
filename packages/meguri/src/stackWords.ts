/** What the panel says about frames that put what lies in them in a row, in each language. */
import type { Anchor, Scrolls, Sizing, Stack } from '@meguri-dev/core';

import { REPEAT_WORDS, type RepeatWords } from './repeatWords';
import { TILT_WORDS, type TiltWords } from './tiltWords';

type Named<T extends string> = Readonly<Record<T, string>>;
export type StackWords = RepeatWords &
  TiltWords & {
    /** The title over the fields. */
    stack: string;
    stackWay: string;
    stackWays: Named<Stack['way'] | 'grid' | 'none'>;
    /** Of a grid. */
    stackColumns: string;
    /** Over how many of them a shape goes. */
    span: string;
    /** Lets a shape stay where it is put in such a frame. */
    floats: string;
    gap: string;
    /** Lets what has no room go into another line. */
    wrap: string;
    lineGap: string;
    paddingAcross: string;
    paddingDown: string;
    stackAlign: string;
    stackAlong: string;
    stackAligns: Named<Stack['along'] | Stack['align']>;
    /** What the width and the height go by. */
    widthBy: string;
    heightBy: string;
    sizings: Named<NonNullable<Sizing['width']> | 'fixed'>;
    /** Shows the fields for that. */
    limits: string;
    /** How short and how long such a side may get; 0 is no limit. */
    least: Named<'width' | 'height'>;
    most: Named<'width' | 'height'>;
    /** Puts a frame around what is chosen. */
    makeStack: string;
    makeSection: string;
    /** What a frame is laid out by. */
    layoutGuides: string;
    showColumns: string;
    columnCount: string;
    columnGap: string;
    columnMargin: string;
    showRows: string;
    rowCount: string;
    rowGap: string;
    rowMargin: string;
    showSquares: string;
    squareSize: string;
    /** Whether a frame hides what lies in it beyond its edge. */
    clips: string;
    /** Which way that comes into sight while the screens are tried. */
    scrolls: string;
    scrollWays: Named<Scrolls | 'none'>;
    /** For a shape in a frame that scrolls. */
    stays: string;
    /** What a shape does when its container gets another size. */
    anchor: string;
    anchorX: string;
    anchorY: string;
    anchorsX: Named<Anchor | 'start'>;
    anchorsY: Named<Anchor | 'start'>;
  };

export const STACK_WORDS: Readonly<Record<'en' | 'ja' | 'zh', StackWords>> = {
  en: {
    ...REPEAT_WORDS.en,
    ...TILT_WORDS.en,
    clips: 'Cut off what reaches beyond it',
    scrolls: 'Scrolls when tried',
    scrollWays: { none: 'No', down: 'Up and down', across: 'Sideways', both: 'Both ways' },
    stays: 'Stays when the frame scrolls',
    layoutGuides: 'Layout guides',
    showColumns: 'Show columns',
    columnCount: 'Columns',
    columnGap: 'Between columns',
    columnMargin: 'Left and right margin',
    showRows: 'Show rows',
    rowCount: 'Rows',
    rowGap: 'Between rows',
    rowMargin: 'Upper and lower margin',
    showSquares: 'Show squares',
    squareSize: 'Side of a square',
    stack: 'Auto layout',
    stackWay: 'Direction',
    stackWays: { none: 'None', row: 'Side by side', column: 'Top to bottom', grid: 'Grid' },
    stackColumns: 'Columns of the grid',
    span: 'Goes over columns',
    floats: 'Place freely, outside of the auto layout',
    gap: 'Gap',
    wrap: 'Wrap into several lines',
    lineGap: 'Gap between lines',
    paddingAcross: 'Padding, left and right',
    paddingDown: 'Padding, top and bottom',
    stackAlign: 'Across',
    stackAlong: 'Along',
    stackAligns: {
      start: 'Start',
      center: 'Center',
      end: 'End',
      between: 'Spread out',
      baseline: 'First lines of the texts',
    },
    widthBy: 'Width by',
    heightBy: 'Height by',
    sizings: { fixed: 'Fixed', content: 'Fit the content', fill: 'Fill the frame' },
    limits: 'Limit how small and large it gets',
    least: { width: 'Min. width', height: 'Min. height' },
    most: { width: 'Max. width (0: none)', height: 'Max. height (0: none)' },
    makeStack: 'Frame with auto layout',
    makeSection: 'Put a section around it',
    anchor: 'With the container',
    anchorX: 'Hold sideways',
    anchorY: 'Hold up and down',
    anchorsX: {
      start: 'Left',
      end: 'Right',
      both: 'Left and right (stretch)',
      center: 'Center',
      scale: 'In proportion',
    },
    anchorsY: {
      start: 'Top',
      end: 'Bottom',
      both: 'Top and bottom (stretch)',
      center: 'Middle',
      scale: 'In proportion',
    },
  },
  ja: {
    ...REPEAT_WORDS.ja,
    ...TILT_WORDS.ja,
    clips: 'はみ出した部分を隠す',
    scrolls: '試すときのスクロール',
    scrollWays: { none: 'しない', down: '縦', across: '横', both: '縦と横' },
    stays: 'スクロールしても動かさない',
    layoutGuides: '配置のガイド',
    showColumns: '列を敷く',
    columnCount: '列の数',
    columnGap: '列の間隔',
    columnMargin: '左右の余白',
    showRows: '行を敷く',
    rowCount: '行の数',
    rowGap: '行の間隔',
    rowMargin: '上下の余白',
    showSquares: '升目を敷く',
    squareSize: '升目の大きさ',
    stack: '自動レイアウト',
    stackWay: '並べる向き',
    stackWays: { none: 'なし', row: '横に並べる', column: '縦に並べる', grid: '升目に並べる' },
    stackColumns: '升目の列の数',
    span: 'またがる列の数',
    floats: '自動レイアウトから外して自由に置く',
    gap: '間隔',
    wrap: '入りきらないときは折り返す',
    lineGap: '行の間隔',
    paddingAcross: '左右の余白',
    paddingDown: '上下の余白',
    stackAlign: 'そろえる位置',
    stackAlong: '詰める位置',
    stackAligns: {
      start: '先頭',
      center: '中央',
      end: '末尾',
      between: '均等に広げる',
      baseline: '文字の 1 行目',
    },
    widthBy: '幅の決め方',
    heightBy: '高さの決め方',
    sizings: { fixed: '固定', content: '中身に合う', fill: 'いっぱい' },
    limits: '最小と最大を決める',
    least: { width: '最小の幅', height: '最小の高さ' },
    most: { width: '最大の幅（0 はなし）', height: '最大の高さ（0 はなし）' },
    makeStack: '自動レイアウトの枠で囲む',
    makeSection: 'セクションで囲む',
    anchor: '入れ物の大きさに合わせる',
    anchorX: '横の固定',
    anchorY: '縦の固定',
    anchorsX: {
      start: '左',
      end: '右',
      both: '左右（伸び縮み）',
      center: '中央',
      scale: '割合で伸び縮み',
    },
    anchorsY: {
      start: '上',
      end: '下',
      both: '上下（伸び縮み）',
      center: '中央',
      scale: '割合で伸び縮み',
    },
  },
  zh: {
    ...REPEAT_WORDS.zh,
    ...TILT_WORDS.zh,
    clips: '隐藏超出的部分',
    scrolls: '试用时滚动',
    scrollWays: { none: '不滚动', down: '纵向', across: '横向', both: '纵向和横向' },
    stays: '滚动时保持不动',
    layoutGuides: '布局参考线',
    showColumns: '显示列',
    columnCount: '列数',
    columnGap: '列间距',
    columnMargin: '左右边距',
    showRows: '显示行',
    rowCount: '行数',
    rowGap: '行间距',
    rowMargin: '上下边距',
    showSquares: '显示方格',
    squareSize: '方格边长',
    stack: '自动布局',
    stackWay: '排列方向',
    stackWays: { none: '无', row: '横向排列', column: '纵向排列', grid: '网格排列' },
    stackColumns: '网格的列数',
    span: '跨越的列数',
    floats: '脱离自动布局，自由放置',
    gap: '间距',
    wrap: '放不下时换行',
    lineGap: '行间距',
    paddingAcross: '左右边距',
    paddingDown: '上下边距',
    stackAlign: '对齐位置',
    stackAlong: '分布位置',
    stackAligns: {
      start: '开头',
      center: '居中',
      end: '末尾',
      between: '均匀分布',
      baseline: '文字的第一行',
    },
    widthBy: '宽度方式',
    heightBy: '高度方式',
    sizings: { fixed: '固定', content: '适应内容', fill: '填满框架' },
    limits: '限制最小和最大尺寸',
    least: { width: '最小宽度', height: '最小高度' },
    most: { width: '最大宽度（0 为不限）', height: '最大高度（0 为不限）' },
    makeStack: '用自动布局框架包住',
    makeSection: '用分区包住',
    anchor: '随容器变化',
    anchorX: '水平固定',
    anchorY: '垂直固定',
    anchorsX: {
      start: '左',
      end: '右',
      both: '左右（拉伸）',
      center: '居中',
      scale: '按比例缩放',
    },
    anchorsY: {
      start: '上',
      end: '下',
      both: '上下（拉伸）',
      center: '居中',
      scale: '按比例缩放',
    },
  },
};
