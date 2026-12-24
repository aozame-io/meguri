/** What the panel says about frames that put what lies in them in a row, in each language. */
import type { Sizing, Stack } from '@meguri-dev/core';

type Named<T extends string> = Readonly<Record<T, string>>;
export type StackWords = {
  /** The title over the fields. */
  stack: string;
  stackWay: string;
  stackWays: Named<Stack['way'] | 'none'>;
  gap: string;
  paddingAcross: string;
  paddingDown: string;
  stackAlign: string;
  stackAlong: string;
  stackAligns: Named<Stack['along']>;
  /** What the width and the height go by. */
  widthBy: string;
  heightBy: string;
  sizings: Named<NonNullable<Sizing['width']> | 'fixed'>;
  /** Puts a frame around what is chosen. */
  makeStack: string;
};

export const STACK_WORDS: Readonly<Record<'en' | 'ja' | 'zh', StackWords>> = {
  en: {
    stack: 'Auto layout',
    stackWay: 'Direction',
    stackWays: { none: 'None', row: 'Side by side', column: 'Top to bottom' },
    gap: 'Gap',
    paddingAcross: 'Padding, left and right',
    paddingDown: 'Padding, top and bottom',
    stackAlign: 'Across',
    stackAlong: 'Along',
    stackAligns: { start: 'Start', center: 'Center', end: 'End', between: 'Spread out' },
    widthBy: 'Width by',
    heightBy: 'Height by',
    sizings: { fixed: 'Fixed', content: 'Fit the content', fill: 'Fill the frame' },
    makeStack: 'Frame with auto layout',
  },
  ja: {
    stack: '自動レイアウト',
    stackWay: '並べる向き',
    stackWays: { none: 'なし', row: '横に並べる', column: '縦に並べる' },
    gap: '間隔',
    paddingAcross: '左右の余白',
    paddingDown: '上下の余白',
    stackAlign: 'そろえる位置',
    stackAlong: '詰める位置',
    stackAligns: { start: '先頭', center: '中央', end: '末尾', between: '均等に広げる' },
    widthBy: '幅の決め方',
    heightBy: '高さの決め方',
    sizings: { fixed: '固定', content: '中身に合う', fill: 'いっぱい' },
    makeStack: '自動レイアウトの枠で囲む',
  },
  zh: {
    stack: '自动布局',
    stackWay: '排列方向',
    stackWays: { none: '无', row: '横向排列', column: '纵向排列' },
    gap: '间距',
    paddingAcross: '左右边距',
    paddingDown: '上下边距',
    stackAlign: '对齐位置',
    stackAlong: '分布位置',
    stackAligns: { start: '开头', center: '居中', end: '末尾', between: '均匀分布' },
    widthBy: '宽度方式',
    heightBy: '高度方式',
    sizings: { fixed: '固定', content: '适应内容', fill: '填满框架' },
    makeStack: '用自动布局框架包住',
  },
};
