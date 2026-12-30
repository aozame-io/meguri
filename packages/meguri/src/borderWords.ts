/** What the panel says about the line around a shape and its corners, in each language. */
import type { Border } from '@meguri-dev/core/internal';

type Side = keyof NonNullable<Border['sides']>;
export type BorderWords = {
  border: string;
  linePlace: string;
  linePlaces: Readonly<Record<'center' | NonNullable<Border['place']>, string>>;
  lineEnds: string;
  lineEndKinds: Readonly<Record<'flat' | NonNullable<Border['cap']>, string>>;
  lineCorners: string;
  lineCornerKinds: Readonly<Record<'round' | NonNullable<Border['join']>, string>>;
  dashLong: string;
  dashGap: string;
  /** All of them in a row, a dash and a gap in turn. */
  dashAll: string;
  /** Corners below this angle are cut off. */
  sharpest: string;
  linePaints: string;
  eachSide: string;
  sides: Readonly<Record<Side, string>>;
  eachCorner: string;
  cornerNames: Readonly<Record<'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft', string>>;
  cornerSmooth: string;
};

export const BORDER_WORDS: Readonly<Record<'en' | 'ja' | 'zh', BorderWords>> = {
  en: {
    border: 'Line and corners',
    linePlace: 'Line lies',
    linePlaces: { center: 'On the edge', inside: 'Inside', outside: 'Outside' },
    lineEnds: 'Line ends',
    lineEndKinds: { flat: 'Cut off', round: 'Round', square: 'Square' },
    lineCorners: 'Line corners',
    lineCornerKinds: { round: 'Round', miter: 'Pointed', bevel: 'Cut off' },
    dashLong: 'Dash length',
    dashGap: 'Dash gap',
    dashAll: 'Dashes and gaps',
    sharpest: 'Pointed from',
    linePaints: 'Paints over the line',
    eachSide: 'A width for each side',
    sides: { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' },
    eachCorner: 'A radius for each corner',
    cornerNames: {
      topLeft: 'Top left',
      topRight: 'Top right',
      bottomRight: 'Bottom right',
      bottomLeft: 'Bottom left',
    },
    cornerSmooth: 'Smooth corners',
  },
  ja: {
    border: '線と角',
    linePlace: '線の位置',
    linePlaces: { center: '縁の上', inside: '内側', outside: '外側' },
    lineEnds: '線の端',
    lineEndKinds: { flat: 'まっすぐ', round: '丸', square: '四角' },
    lineCorners: '線の角',
    lineCornerKinds: { round: '丸', miter: 'とがらせる', bevel: '切り落とす' },
    dashLong: '破線の長さ',
    dashGap: '破線のすき間',
    dashAll: '線とすき間の並び',
    sharpest: 'とがらせる角度',
    linePaints: '線の塗りの重ね',
    eachSide: '辺ごとに太さを決める',
    sides: { top: '上', right: '右', bottom: '下', left: '左' },
    eachCorner: '角ごとに半径を決める',
    cornerNames: { topLeft: '左上', topRight: '右上', bottomRight: '右下', bottomLeft: '左下' },
    cornerSmooth: '角のなめらかさ',
  },
  zh: {
    border: '线条与圆角',
    linePlace: '线条位置',
    linePlaces: { center: '边缘上', inside: '内侧', outside: '外侧' },
    lineEnds: '线条端点',
    lineEndKinds: { flat: '平头', round: '圆头', square: '方头' },
    lineCorners: '线条转角',
    lineCornerKinds: { round: '圆角', miter: '尖角', bevel: '斜切' },
    dashLong: '虚线长度',
    dashGap: '虚线间隔',
    dashAll: '线段与间隔',
    sharpest: '尖角的最小角度',
    linePaints: '叠加在线条上的填充',
    eachSide: '分别设定各边粗细',
    sides: { top: '上', right: '右', bottom: '下', left: '左' },
    eachCorner: '分别设定各角半径',
    cornerNames: { topLeft: '左上', topRight: '右上', bottomRight: '右下', bottomLeft: '左下' },
    cornerSmooth: '圆角平滑度',
  },
};
