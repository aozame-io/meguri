/** The words for the way of a line and for what it is made of, in each language. */
import type { Line } from '@meguri-dev/core';
import type { Body } from '@meguri-dev/core/internal';

export type RouteName = Line['route'] | NonNullable<Line['leans']> | 'curved';
export type BodyName = Body['as'] | 'single';
export type LineWords = {
  /** The ways that a line can take. */
  routes: Readonly<Record<RouteName, string>>;
  /** A straight line meets the edges of both shapes squarely. */
  upright: string;
  lineBody: string;
  lineBodies: Readonly<Record<BodyName, string>>;
  /** Of the pipe, or from one line of two to the other. */
  bodyWidth: string;
  /** How much broader the head of a broad arrow is. */
  headWidth: string;
  lineFill: string;
  /** What few need of a line. */
  moreLine: string;
  /** Of the signs at the ends. */
  startSize: string;
  endSize: string;
  /** Between the line and the shape. */
  startGap: string;
  endGap: string;
};

export const LINE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', LineWords>> = {
  en: {
    routes: {
      straight: 'Straight',
      orthogonal: 'Right angles',
      around: 'Around shapes',
      curved: 'Curved',
      across: 'Across first',
      down: 'Down first',
      entity: 'Between tables',
      isometric: 'Isometric',
      isometricDown: 'Isometric, the other way',
    },
    upright: 'Squarely between the shapes',
    lineBody: 'Line kind',
    lineBodies: {
      single: 'One line',
      double: 'Two lines',
      arrow: 'Broad arrow',
      pipe: 'Pipe',
      wire: 'Wire',
      lined: 'Color inside',
    },
    bodyWidth: 'Breadth',
    headWidth: 'Extra breadth of the head',
    lineFill: 'Color inside the line',
    moreLine: 'More about the line',
    startSize: 'Start size',
    endSize: 'End size',
    startGap: 'Gap at start',
    endGap: 'Gap at end',
  },
  ja: {
    routes: {
      straight: '直線',
      orthogonal: '直角',
      around: '図形をよける',
      curved: '曲線',
      across: '直角（横から）',
      down: '直角（縦から）',
      entity: '表と表の間',
      isometric: '等角',
      isometricDown: '等角（逆向き）',
    },
    upright: '図形の辺にまっすぐ当てる',
    lineBody: '線の種類',
    lineBodies: {
      single: '1 本線',
      double: '二重線',
      arrow: '太い矢印',
      pipe: 'パイプ',
      wire: '縞模様',
      lined: '縁取り',
    },
    bodyWidth: '線の幅',
    headWidth: '矢じりの張り出し',
    lineFill: '線の中の色',
    moreLine: '線の細かい設定',
    startSize: '始点の大きさ',
    endSize: '終点の大きさ',
    startGap: '始点のすき間',
    endGap: '終点のすき間',
  },
  zh: {
    routes: {
      straight: '直线',
      orthogonal: '直角',
      around: '绕开图形',
      curved: '曲线',
      across: '直角（先横后竖）',
      down: '直角（先竖后横）',
      entity: '表与表之间',
      isometric: '等轴测',
      isometricDown: '等轴测（反向）',
    },
    upright: '垂直接到图形的边',
    lineBody: '线的种类',
    lineBodies: {
      single: '单线',
      double: '双线',
      arrow: '宽箭头',
      pipe: '管道',
      wire: '条纹线',
      lined: '描边线',
    },
    bodyWidth: '线的宽度',
    headWidth: '箭头加宽',
    lineFill: '线内颜色',
    moreLine: '更多线条设置',
    startSize: '起点大小',
    endSize: '终点大小',
    startGap: '起点间距',
    endGap: '终点间距',
  },
};
