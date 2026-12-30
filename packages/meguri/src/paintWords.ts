/** What the panel says about the paints over the fill of a shape, in each language. */
import type { PaintKind } from '@meguri-dev/core/internal';

export type PaintWords = {
  paints: string;
  addPaint: string;
  /** One of them, counted from 1 at the bottom. */
  paint: (number: number) => string;
  removePaint: (number: number) => string;
  /** It stays, but is not drawn. */
  hidePaint: (number: number) => string;
  /** Over the next one. */
  raisePaint: (number: number) => string;
  paintKind: string;
  paintKinds: Readonly<Record<PaintKind, string>>;
  /** How a picture lies in the shape. The other ways are those of a shape that is a picture. */
  paintFit: string;
  tiled: string;
  tileScale: string;
  paintOpacity: string;
  /** Waits for a press on the shape that is the pattern, and what the button says by then. */
  pickSource: string;
  pickingSource: string;
  patternSource: string;
  noSource: string;
  /** One that is not in the list, or not in the page any more. */
  otherSource: string;
  tileGapX: string;
  tileGapY: string;
  tileOffset: string;
  tileOffsets: Readonly<Record<'none' | 'rows' | 'columns', string>>;
  paintAngle: string;
  patternGap: string;
  patternSize: string;
  addStop: string;
  /** One of the colors of a gradient, counted from 1. */
  stop: (number: number) => string;
  removeStop: (number: number) => string;
  /** Shows handles on the drawing to pull it by. */
  pullPaint: string;
  paintAcross: string;
  paintDown: string;
  paintReach: string;
  /** Where it is on the way, and how much of it can be seen. */
  stopAt: string;
  stopOpacity: string;
};

export const PAINT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PaintWords>> = {
  en: {
    paints: 'Paints over the fill',
    addPaint: 'Add a paint',
    paint: (number) => `Paint ${String(number)}`,
    removePaint: (number) => `Remove paint ${String(number)}`,
    hidePaint: (number) => `Hide paint ${String(number)}`,
    raisePaint: (number) => `Move paint ${String(number)} up`,
    paintKind: 'Kind',
    paintKinds: {
      linear: 'Gradient',
      radial: 'Gradient from the middle',
      conic: 'Gradient around the middle',
      diamond: 'Gradient as a diamond',
      dots: 'Dots',
      lines: 'Lines',
      grid: 'Grid',
      checks: 'Checks',
      grain: 'Grain',
      picture: 'Picture',
      shape: 'Another shape',
      color: 'Plain color',
    },
    paintFit: 'Lies',
    tiled: 'Side by side',
    tileScale: 'Size of each',
    pickSource: 'Choose on the drawing',
    pickingSource: 'Press the shape…',
    patternSource: 'Pattern',
    noSource: 'None yet',
    otherSource: 'Another one',
    tileGapX: 'Room between, across',
    tileGapY: 'Room between, down',
    tileOffset: 'Further by half',
    tileOffsets: { none: 'None', rows: 'Every other row', columns: 'Every other column' },
    paintOpacity: 'Paint opacity',
    paintAngle: 'Angle',
    patternGap: 'Gap',
    patternSize: 'Thickness',
    addStop: 'Add a color',
    stop: (number) => `Color ${String(number)}`,
    removeStop: (number) => `Remove color ${String(number)}`,
    pullPaint: 'Pull it on the drawing',
    paintAcross: 'Middle, from the left',
    paintDown: 'Middle, from the top',
    paintReach: 'Reaches',
    stopAt: 'Place',
    stopOpacity: 'Seen',
  },
  ja: {
    paints: '塗りの重ね',
    addPaint: '塗りを重ねる',
    paint: (number) => `塗り ${String(number)}`,
    removePaint: (number) => `塗り ${String(number)} を外す`,
    hidePaint: (number) => `塗り ${String(number)} を隠す`,
    raisePaint: (number) => `塗り ${String(number)} を上へ`,
    paintKind: '種類',
    paintKinds: {
      linear: 'グラデーション',
      radial: '中央から外へのグラデーション',
      conic: '中央を回るグラデーション',
      diamond: 'ひし形のグラデーション',
      dots: '水玉',
      lines: 'しま',
      grid: '格子',
      checks: '市松',
      grain: '粒',
      picture: '画像',
      shape: 'ほかの図形',
      color: '1 色',
    },
    paintFit: '入れ方',
    tiled: '並べる',
    tileScale: '1 枚の大きさ',
    pickSource: '図の上で選ぶ',
    pickingSource: '図形を押してください…',
    patternSource: '模様にする図形',
    noSource: 'まだ無い',
    otherSource: 'ほかの図形',
    tileGapX: '横の間隔',
    tileGapY: '縦の間隔',
    tileOffset: '半分ずらす',
    tileOffsets: { none: 'ずらさない', rows: '1 行おきに', columns: '1 列おきに' },
    paintOpacity: '塗りの不透明度',
    paintAngle: '角度',
    patternGap: '間隔',
    patternSize: '太さ',
    addStop: '色を足す',
    stop: (number) => `色 ${String(number)}`,
    removeStop: (number) => `色 ${String(number)} を外す`,
    pullPaint: '図の上で動かす',
    paintAcross: '中心（左から）',
    paintDown: '中心（上から）',
    paintReach: '広がり',
    stopAt: '位置',
    stopOpacity: '濃さ',
  },
  zh: {
    paints: '叠加的填充',
    addPaint: '叠加填充',
    paint: (number) => `填充 ${String(number)}`,
    removePaint: (number) => `移除填充 ${String(number)}`,
    hidePaint: (number) => `隐藏填充 ${String(number)}`,
    raisePaint: (number) => `将填充 ${String(number)} 上移`,
    paintKind: '种类',
    paintKinds: {
      linear: '渐变',
      radial: '从中心向外的渐变',
      conic: '围绕中心的渐变',
      diamond: '菱形渐变',
      dots: '圆点',
      lines: '条纹',
      grid: '网格',
      checks: '棋盘格',
      grain: '颗粒',
      picture: '图片',
      shape: '其他图形',
      color: '单色',
    },
    paintFit: '放置方式',
    tiled: '平铺',
    tileScale: '每张大小',
    pickSource: '在图上选择',
    pickingSource: '请按下图形…',
    patternSource: '作为图案的图形',
    noSource: '尚未选择',
    otherSource: '其他图形',
    tileGapX: '横向间距',
    tileGapY: '纵向间距',
    tileOffset: '错开一半',
    tileOffsets: { none: '不错开', rows: '每隔一行', columns: '每隔一列' },
    paintOpacity: '填充不透明度',
    paintAngle: '角度',
    patternGap: '间隔',
    patternSize: '粗细',
    addStop: '添加颜色',
    stop: (number) => `颜色 ${String(number)}`,
    removeStop: (number) => `移除颜色 ${String(number)}`,
    pullPaint: '在图上拖动',
    paintAcross: '中心（距左侧）',
    paintDown: '中心（距上方）',
    paintReach: '范围',
    stopAt: '位置',
    stopOpacity: '浓度',
  },
};
