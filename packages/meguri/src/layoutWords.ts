/** The names of the layouts, in each language. */
import type { LayoutName } from '@meguri-dev/core/internal';

import type { MindWords } from './mindWords';

type ArrangeWords = {
  /** The title over the buttons. */
  layout: string;
  layouts: Readonly<Record<LayoutName, string>>;
  /** Between what stands beside each other. */
  layoutGap: string;
  /** Up instead of down, and to the left instead of to the right. */
  layoutTurned: string;
  /** What a container does by itself with what lies in it. */
  orderInside: string;
  noOrder: string;
};
/** A mind map is the layout that goes on by itself. */
export type LayoutWords = ArrangeWords & MindWords;

export const LAYOUT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ArrangeWords>> = {
  en: {
    layout: 'Arrange by the lines',
    layouts: {
      down: 'Flow down',
      right: 'Flow to the right',
      tree: 'Tree down',
      treeRight: 'Tree to the right',
      chart: 'Organization chart',
      mind: 'Mind map',
      radial: 'Rings around the first one',
      circle: 'One circle',
      organic: 'Groups by their lines',
      neat: 'Tidy up where they stand',
      apart: 'Move apart what overlaps',
      lines: 'Only find new ways for the lines',
    },
    layoutGap: 'Space between',
    layoutTurned: 'The other way round',
    orderInside: 'Arrange what is in it',
    noOrder: 'By hand',
  },
  ja: {
    layout: '線のつながりで並べる',
    layouts: {
      down: '上から下へ並べる',
      right: '左から右へ並べる',
      tree: '木の形で上から下へ',
      treeRight: '木の形で左から右へ',
      chart: '組織図',
      mind: 'マインドマップ',
      radial: '最初の図形を囲む輪に並べる',
      circle: '1 つの円に並べる',
      organic: 'つながりの近いものを集める',
      neat: '今の並びのまま整える',
      apart: '重なっている図形を離す',
      lines: '線だけ引き直す',
    },
    layoutGap: '図形の間隔',
    layoutTurned: '逆向きに並べる',
    orderInside: '中身の並べ方',
    noOrder: '手で置く',
  },
  zh: {
    layout: '按连线排列',
    layouts: {
      down: '从上到下排列',
      right: '从左到右排列',
      tree: '树形，从上到下',
      treeRight: '树形，从左到右',
      chart: '组织结构图',
      mind: '思维导图',
      radial: '围绕起点排成环形',
      circle: '排成一个圆',
      organic: '按连线聚集',
      neat: '保持现有布局并整理',
      apart: '分开重叠的图形',
      lines: '只重新走线',
    },
    layoutGap: '图形间距',
    layoutTurned: '反方向排列',
    orderInside: '内部排列',
    noOrder: '手动放置',
  },
};
