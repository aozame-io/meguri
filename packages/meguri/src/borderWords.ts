/** What the panel says about the line around a shape and its corners, in each language. */
import type { Border, Brush } from '@meguri-dev/core/internal';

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
  lineBrush: string;
  lineBrushes: Readonly<Record<'pen' | Brush, string>>;
  widths: string;
  widthKinds: Readonly<Record<'even' | 'both' | 'start' | 'end' | 'ends' | 'own', string>>;
  widthPlace: (at: number) => string;
  widthThere: (at: number) => string;
  addWidth: string;
  removeWidth: string;
  waver: string;
  waverFar: string;
  waverOften: string;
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
    lineBrush: 'Drawn with',
    lineBrushes: {
      pen: 'A pen',
      ink: 'Ink',
      pencil: 'A pencil',
      dry: 'A dry brush',
      chalk: 'Chalk',
      spray: 'Spray',
      beads: 'Beads',
    },
    widths: 'Width along the line',
    widthKinds: {
      even: 'The same',
      both: 'Thin at both ends',
      start: 'Thin at the start',
      end: 'Thin at the end',
      ends: 'Thin in the middle',
      own: 'Its own',
    },
    widthPlace: (at) => `Place ${String(at)}`,
    widthThere: (at) => `Width ${String(at)}`,
    addWidth: 'Add a place',
    removeWidth: 'Remove a place',
    waver: 'Wavering',
    waverFar: 'How far it wavers',
    waverOften: 'Length of a wave',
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
    lineBrush: '描くもの',
    lineBrushes: {
      pen: 'ペン',
      ink: 'インク',
      pencil: '鉛筆',
      dry: 'かすれた筆',
      chalk: 'チョーク',
      spray: 'スプレー',
      beads: '玉',
    },
    widths: '場所ごとの太さ',
    widthKinds: {
      even: '同じ',
      both: '両端が細い',
      start: '始まりが細い',
      end: '終わりが細い',
      ends: '真ん中が細い',
      own: '自分で決める',
    },
    widthPlace: (at) => `場所 ${String(at)}`,
    widthThere: (at) => `太さ ${String(at)}`,
    addWidth: '場所を足す',
    removeWidth: '場所を減らす',
    waver: 'ゆらぐ',
    waverFar: 'ゆれる幅',
    waverOften: '波の長さ',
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
    lineBrush: '绘制工具',
    lineBrushes: {
      pen: '钢笔',
      ink: '墨水',
      pencil: '铅笔',
      dry: '干笔',
      chalk: '粉笔',
      spray: '喷漆',
      beads: '珠子',
    },
    widths: '各处的粗细',
    widthKinds: {
      even: '一致',
      both: '两端细',
      start: '起点细',
      end: '终点细',
      ends: '中间细',
      own: '自定义',
    },
    widthPlace: (at) => `位置 ${String(at)}`,
    widthThere: (at) => `粗细 ${String(at)}`,
    addWidth: '添加位置',
    removeWidth: '减少位置',
    waver: '抖动',
    waverFar: '抖动幅度',
    waverOften: '波长',
    eachSide: '分别设定各边粗细',
    sides: { top: '上', right: '右', bottom: '下', left: '左' },
    eachCorner: '分别设定各角半径',
    cornerNames: { topLeft: '左上', topRight: '右上', bottomRight: '右下', bottomLeft: '左下' },
    cornerSmooth: '圆角平滑度',
  },
};
