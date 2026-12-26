/** What the editor says about reading a drawing, in each language. */
import type { Side } from '@meguri-dev/core/internal';

import { HAND_WORDS, type HandWords } from './handWords';

export type InspectWords = HandWords & {
  inspect: string;
  /** While nothing is chosen. */
  inspectHelp: string;
  /** Where a shape is in the one that it lies in. */
  insideX: string;
  insideY: string;
  distances: string;
  /** From the first of the two chosen things, on that side of it. */
  gapSides: Readonly<Record<Side, string>>;
  noGap: string;
  copyCss: string;
  copied: string;
};

export const INSPECT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', InspectWords>> = {
  en: {
    ...HAND_WORDS.en,
    inspect: 'Measures and CSS',
    inspectHelp:
      'Choose a shape to read its size and its CSS. Then hold Alt and point at another one to see how far it is.',
    insideX: 'X in the container',
    insideY: 'Y in the container',
    distances: 'Distance',
    gapSides: { left: 'Left', right: 'Right', top: 'Above', bottom: 'Below' },
    noGap: 'No gap',
    copyCss: 'Copy CSS',
    copied: 'Copied',
  },
  ja: {
    ...HAND_WORDS.ja,
    inspect: '寸法と CSS',
    inspectHelp:
      '図形を選ぶと、大きさと CSS を読めます。選んだまま Alt を押してほかの図形を指すと、間の長さが出ます。',
    insideX: '入れ物の中の X',
    insideY: '入れ物の中の Y',
    distances: '間の長さ',
    gapSides: { left: '左', right: '右', top: '上', bottom: '下' },
    noGap: 'すき間なし',
    copyCss: 'CSS をコピー',
    copied: 'コピーしました',
  },
  zh: {
    ...HAND_WORDS.zh,
    inspect: '尺寸和 CSS',
    inspectHelp:
      '选中图形即可查看其大小和 CSS。保持选中并按住 Alt 指向另一个图形，会显示两者的距离。',
    insideX: '容器内的 X',
    insideY: '容器内的 Y',
    distances: '距离',
    gapSides: { left: '左', right: '右', top: '上', bottom: '下' },
    noGap: '没有间隙',
    copyCss: '复制 CSS',
    copied: '已复制',
  },
};
