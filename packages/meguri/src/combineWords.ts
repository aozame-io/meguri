/** The words for making one shape of several. */
import type { Combine } from '@meguri-dev/core/internal';

export type CombineWords = {
  combine: string;
  combines: Readonly<Record<Combine, string>>;
  /** When no place lies in what was asked for. */
  nothingLeft: string;
  /** Cuts the shapes where their edges cross. */
  divideForms: string;
  /** Over what a shape was made of. */
  madeOf: string;
  editPieces: string;
  takeApart: string;
  /** The shape furthest back cuts the others. */
  mask: string;
  unmask: string;
};

export const COMBINE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', CombineWords>> = {
  en: {
    combine: 'Make one shape',
    combines: {
      unite: 'Unite',
      subtract: 'Cut the front ones out of the back one',
      intersect: 'Keep only what overlaps',
      exclude: 'Cut out what overlaps',
    },
    nothingLeft: 'Nothing would be left of the shapes, so they stay as they are.',
    divideForms: 'Cut into pieces',
    madeOf: 'Made of several shapes',
    editPieces: 'Move the shapes in it',
    takeApart: 'Take apart',
    mask: 'Mask with the back one',
    unmask: 'Remove the mask',
  },
  ja: {
    combine: '1 つの図形にする',
    combines: {
      unite: 'くっつける',
      subtract: '後ろの図形を手前の図形で切り抜く',
      intersect: '重なりだけ残す',
      exclude: '重なりを切り抜く',
    },
    nothingLeft: '何も残らないので、図形はそのままにしました。',
    divideForms: '重なりで切り分ける',
    madeOf: 'いくつかの図形からできた形',
    editPieces: '中の図形を動かす',
    takeApart: '元の図形に分ける',
    mask: 'マスクにする（後ろの形で切り抜く）',
    unmask: 'マスクを外す',
  },
  zh: {
    combine: '合并为一个图形',
    combines: {
      unite: '合并',
      subtract: '用前面的图形剪掉后面的图形',
      intersect: '只保留重叠部分',
      exclude: '剪掉重叠部分',
    },
    nothingLeft: '结果为空，因此图形保持不变。',
    divideForms: '按重叠切分',
    madeOf: '由多个图形组成',
    editPieces: '移动其中的图形',
    takeApart: '拆分为原来的图形',
    mask: '用作蒙版（按后面的形状裁切）',
    unmask: '取消蒙版',
  },
};
