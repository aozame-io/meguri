/** What the editor says about the rulers and the guide lines of a page, in each language. */
import type { GuideAxis } from '@meguri-dev/core/internal';

import { SIGHT_WORDS, type SightWords } from './sightWords';

export type GuideWords = SightWords & {
  rulers: string;
  showRulers: string;
  hideRulers: string;
  /** `x` is a line from top to bottom, `y` one from side to side. */
  addGuide: Readonly<Record<GuideAxis, string>>;
  /** One of them, counted from 1. */
  guideLine: Readonly<Record<GuideAxis, (number: number) => string>>;
  removeGuide: (line: string) => string;
};

export const GUIDE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', GuideWords>> = {
  en: {
    ...SIGHT_WORDS.en,
    rulers: 'Rulers and guide lines',
    showRulers: 'Show rulers',
    hideRulers: 'Hide rulers',
    addGuide: { x: 'Add a vertical guide line', y: 'Add a horizontal guide line' },
    guideLine: {
      x: (number) => `Vertical ${String(number)}`,
      y: (number) => `Horizontal ${String(number)}`,
    },
    removeGuide: (line) => `Remove ${line}`,
  },
  ja: {
    ...SIGHT_WORDS.ja,
    rulers: 'ものさしとガイド線',
    showRulers: 'ものさしを表示',
    hideRulers: 'ものさしを隠す',
    addGuide: { x: '縦のガイド線を追加', y: '横のガイド線を追加' },
    guideLine: {
      x: (number) => `縦 ${String(number)}`,
      y: (number) => `横 ${String(number)}`,
    },
    removeGuide: (line) => `${line} を削除`,
  },
  zh: {
    ...SIGHT_WORDS.zh,
    rulers: '标尺和参考线',
    showRulers: '显示标尺',
    hideRulers: '隐藏标尺',
    addGuide: { x: '添加垂直参考线', y: '添加水平参考线' },
    guideLine: {
      x: (number) => `垂直 ${String(number)}`,
      y: (number) => `水平 ${String(number)}`,
    },
    removeGuide: (line) => `删除${line}`,
  },
};
