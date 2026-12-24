/** The words for the hand-drawn look, for what moves along lines and for where lines cross. */
import type { Flow, Jump, SketchFill } from '@meguri-dev/core/internal';

export type EffectWords = {
  sketch: string;
  sketchFill: string;
  sketchFills: Readonly<Record<SketchFill, string>>;
  flow: string;
  flows: Readonly<Record<'none' | Flow['as'], string>>;
  flowReverse: string;
  /** The buttons that stop what moves, and let it go on. */
  flowOff: string;
  flowOn: string;
  /** What a line does where it crosses others. */
  jump: string;
  jumps: Readonly<Record<'none' | Jump['as'], string>>;
  jumpSize: string;
};
const en: EffectWords = {
  sketch: 'Hand-drawn',
  sketchFill: 'Filling',
  sketchFills: {
    hachure: 'Hatched',
    'cross-hatch': 'Cross-hatched',
    zigzag: 'Zigzag',
    'zigzag-line': 'Zigzag lines',
    dashed: 'Dashes',
    dots: 'Dots',
    solid: 'Solid',
  },
  flow: 'Flow',
  flows: { none: 'None', dash: 'Dashes', dot: 'Dots', ring: 'Rings' },
  flowReverse: 'Flows backward',
  flowOff: 'Stop the flow',
  flowOn: 'Let it flow',
  jump: 'Crossings',
  jumps: { none: 'Straight over', arc: 'Bow', gap: 'Gap', sharp: 'Peak', line: 'Gap with strokes' },
  jumpSize: 'Width of crossings',
};
const ja: EffectWords = {
  sketch: '手書き風',
  sketchFill: '塗り方',
  sketchFills: {
    hachure: '斜線',
    'cross-hatch': '格子の斜線',
    zigzag: 'ジグザグ',
    'zigzag-line': 'ジグザグの線',
    dashed: '破線',
    dots: '点',
    solid: '塗りつぶし',
  },
  flow: '流れ',
  flows: { none: 'なし', dash: '破線', dot: '点', ring: '輪' },
  flowReverse: '逆向きに流す',
  flowOff: '流れを止める',
  flowOn: '流れを動かす',
  jump: '線の交差',
  jumps: {
    none: 'そのまま',
    arc: '弧で越える',
    gap: 'すき間',
    sharp: '山形で越える',
    line: '縦棒とすき間',
  },
  jumpSize: '交差の幅',
};
const zh: EffectWords = {
  sketch: '手绘风格',
  sketchFill: '填充方式',
  sketchFills: {
    hachure: '斜线',
    'cross-hatch': '交叉斜线',
    zigzag: '之字形',
    'zigzag-line': '之字形线条',
    dashed: '虚线',
    dots: '圆点',
    solid: '纯色',
  },
  flow: '流动',
  flows: { none: '无', dash: '虚线', dot: '圆点', ring: '圆环' },
  flowReverse: '反向流动',
  flowOff: '停止流动',
  flowOn: '继续流动',
  jump: '线条交叉',
  jumps: {
    none: '直接穿过',
    arc: '弧形跨越',
    gap: '断开',
    sharp: '尖角跨越',
    line: '断开并加竖线',
  },
  jumpSize: '交叉处宽度',
};
export const EFFECT_WORDS = { en, ja, zh };
