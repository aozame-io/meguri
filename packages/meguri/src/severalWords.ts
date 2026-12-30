/** What the editor says about several things at once, in each language. */
import type { Alike } from '@meguri-dev/core/internal';

import { SCALE_WORDS, type ScaleWords } from './scaleWords';

export type SeveralWords = ScaleWords & {
  gapBetween: Readonly<Record<'x' | 'y', string>>;
  swapPlaces: string;
  /** The label that counts a thing, and what stands on it instead. */
  numbered: string;
  ownNumber: string;
  selectAlike: Readonly<Record<Alike, string>>;
  /** The part of the panel for the text and the names of all that is chosen. */
  several: string;
  textOfAll: string;
  textsDiffer: string;
  nameOfAll: string;
  nameAll: string;
  nameHint: string;
};

export const SEVERAL_WORDS: Readonly<Record<'en' | 'ja' | 'zh', SeveralWords>> = {
  en: {
    ...SCALE_WORDS.en,
    gapBetween: { x: 'Gap across', y: 'Gap down' },
    swapPlaces: 'Swap places',
    numbered: 'Number label',
    ownNumber: 'Its number, counted while empty',
    selectAlike: {
      look: 'Select all with this look',
      fill: 'Select all with this fill',
      stroke: 'Select all with this line',
      letters: 'Select all with these letters',
      form: 'Select all of this form',
    },
    several: 'Text and names of all',
    textOfAll: 'Text',
    textsDiffer: 'They differ',
    nameOfAll: 'Names',
    nameAll: 'Give names',
    nameHint: '# is a number from 1 on, ## the same as 01, and * the name it has now.',
  },
  ja: {
    ...SCALE_WORDS.ja,
    gapBetween: { x: '横のすき間', y: '縦のすき間' },
    swapPlaces: '場所を入れ替える',
    numbered: '番号の札',
    ownNumber: '番号（空なら自動）',
    selectAlike: {
      look: '同じ見た目のものを選ぶ',
      fill: '同じ塗りのものを選ぶ',
      stroke: '同じ線のものを選ぶ',
      letters: '同じ文字の見た目のものを選ぶ',
      form: '同じ形のものを選ぶ',
    },
    several: '全部の文字と名前',
    textOfAll: '文字',
    textsDiffer: 'それぞれ違う',
    nameOfAll: '名前',
    nameAll: '名前を付ける',
    nameHint: '# は 1 からの番号、## は 01 のような番号、* は今の名前になります。',
  },
  zh: {
    ...SCALE_WORDS.zh,
    gapBetween: { x: '水平间距', y: '垂直间距' },
    swapPlaces: '交换位置',
    numbered: '编号标签',
    ownNumber: '编号（留空则自动）',
    selectAlike: {
      look: '选择外观相同的内容',
      fill: '选择填充相同的内容',
      stroke: '选择线条相同的内容',
      letters: '选择文字外观相同的内容',
      form: '选择形状相同的内容',
    },
    several: '全部文字和名称',
    textOfAll: '文字',
    textsDiffer: '各不相同',
    nameOfAll: '名称',
    nameAll: '命名',
    nameHint: '# 是从 1 开始的编号，## 是 01 这样的编号，* 是现在的名称。',
  },
};
