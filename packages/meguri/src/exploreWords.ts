import type { Way } from '@meguri-dev/core';

/** The words of the window that goes along the lines of the drawing, in each language. */
export type ExploreWords = {
  /** The button in the bar, and the title of the window. */
  explore: string;
  exploreBack: string;
  /** How many shapes lead to the one in sight, and how many it leads to. */
  exploreCounts: (from: number, to: number) => string;
  /** How far away shapes are shown, counted in lines. */
  exploreLevels: (count: number) => string;
  exploreLess: string;
  exploreMore: string;
  /** The list of which lines count. */
  exploreWay: string;
  exploreWays: Readonly<Record<Way, string>>;
  /** On the sign for shapes that were left out. */
  exploreLeft: (count: number) => string;
  /** Closes the window, and shows the shape on the page. */
  exploreShow: string;
  exploreClose: string;
};

export const EXPLORE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ExploreWords>> = {
  en: {
    explore: 'Follow the lines',
    exploreBack: 'Back',
    exploreCounts: (from, to) => `${String(from)} in, ${String(to)} out`,
    exploreLevels: (count) => (count === 1 ? '1 line away' : `${String(count)} lines away`),
    exploreLess: 'Show less',
    exploreMore: 'Show more',
    exploreWay: 'Lines',
    exploreWays: { both: 'Both ways', out: 'Only out', in: 'Only in' },
    exploreLeft: (count) => `${String(count)} more`,
    exploreShow: 'Show on the page',
    exploreClose: 'Close',
  },
  ja: {
    explore: 'つながりをたどる',
    exploreBack: '戻る',
    exploreCounts: (from, to) => `来る元 ${String(from)}、行き先 ${String(to)}`,
    exploreLevels: (count) => `線 ${String(count)} 本先まで`,
    exploreLess: '範囲を狭める',
    exploreMore: '範囲を広げる',
    exploreWay: '線の向き',
    exploreWays: { both: '両方', out: '行き先だけ', in: '来る元だけ' },
    exploreLeft: (count) => `ほか ${String(count)} 個`,
    exploreShow: 'ページで見る',
    exploreClose: '閉じる',
  },
  zh: {
    explore: '沿连线浏览',
    exploreBack: '返回',
    exploreCounts: (from, to) => `来源 ${String(from)}，去向 ${String(to)}`,
    exploreLevels: (count) => `${String(count)} 条连线以内`,
    exploreLess: '缩小范围',
    exploreMore: '扩大范围',
    exploreWay: '连线方向',
    exploreWays: { both: '双向', out: '仅去向', in: '仅来源' },
    exploreLeft: (count) => `另有 ${String(count)} 个`,
    exploreShow: '在页面中查看',
    exploreClose: '关闭',
  },
};
