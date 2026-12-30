/** What the panel says about the effects of a shape, in each language. */
import type { EffectKind, Mix } from '@meguri-dev/core/internal';

export type CastWords = {
  effects: string;
  addEffect: string;
  /** One of them, counted from 1 at the top. */
  effect: (number: number) => string;
  removeEffect: (number: number) => string;
  /** It stays, but is not drawn. */
  hideEffect: (number: number) => string;
  /** Over the next one. */
  raiseEffect: (number: number) => string;
  effectKind: string;
  effectKinds: Readonly<Record<EffectKind, string>>;
  /** The blur at the other end, and where that is. */
  effectUntil: string;
  effectGrows: string;
  effectAngle: string;
  effectBend: string;
  effectDepth: string;
  effectLight: string;
  effectRough: string;
  effectGrain: string;
  effectSpread: string;
  effectBlur: string;
  mix: string;
  mixes: Readonly<Record<Mix, string>>;
};

export const CAST_WORDS: Readonly<Record<'en' | 'ja' | 'zh', CastWords>> = {
  en: {
    effects: 'Effects and mixing',
    addEffect: 'Add an effect',
    effect: (number) => `Effect ${String(number)}`,
    removeEffect: (number) => `Remove effect ${String(number)}`,
    hideEffect: (number) => `Hide effect ${String(number)}`,
    raiseEffect: (number) => `Move effect ${String(number)} up`,
    effectKind: 'Kind',
    effectKinds: {
      shadow: 'Shadow',
      inner: 'Shadow inside',
      blur: 'Blur of the shape',
      backdrop: 'Blur of what is behind',
      glass: 'Glass',
      texture: 'Rough edge',
    },
    effectGrows: 'Changes along the way',
    effectUntil: 'Blur at the end',
    effectAngle: 'Angle',
    effectBend: 'Bend',
    effectDepth: 'Depth of the edge',
    effectLight: 'Light',
    effectRough: 'Roughness',
    effectGrain: 'Grain size',
    effectSpread: 'Spread',
    effectBlur: 'Blur',
    mix: 'Mix with below',
    mixes: {
      normal: 'Normal',
      multiply: 'Multiply',
      screen: 'Screen',
      overlay: 'Overlay',
      darken: 'Darken',
      lighten: 'Lighten',
      'color-dodge': 'Color dodge',
      'color-burn': 'Color burn',
      'hard-light': 'Hard light',
      'soft-light': 'Soft light',
      difference: 'Difference',
      exclusion: 'Exclusion',
      hue: 'Hue',
      saturation: 'Saturation',
      color: 'Color',
      luminosity: 'Luminosity',
    },
  },
  ja: {
    effects: '効果と混ぜ方',
    addEffect: '効果を追加',
    effect: (number) => `効果 ${String(number)}`,
    removeEffect: (number) => `効果 ${String(number)} を外す`,
    hideEffect: (number) => `効果 ${String(number)} を隠す`,
    raiseEffect: (number) => `効果 ${String(number)} を上へ`,
    effectKind: '種類',
    effectKinds: {
      shadow: '影',
      inner: '内側の影',
      blur: '図形のぼかし',
      backdrop: '後ろのぼかし',
      glass: 'ガラス',
      texture: 'ざらついた縁',
    },
    effectGrows: 'だんだん変える',
    effectUntil: '終わりのぼかし',
    effectAngle: '角度',
    effectBend: '曲がり方',
    effectDepth: '縁の幅',
    effectLight: '光の強さ',
    effectRough: '粗さ',
    effectGrain: '粒の大きさ',
    effectSpread: '広がり',
    effectBlur: 'ぼかし',
    mix: '下との混ぜ方',
    mixes: {
      normal: '通常',
      multiply: '乗算',
      screen: 'スクリーン',
      overlay: 'オーバーレイ',
      darken: '比較（暗）',
      lighten: '比較（明）',
      'color-dodge': '覆い焼き',
      'color-burn': '焼き込み',
      'hard-light': 'ハードライト',
      'soft-light': 'ソフトライト',
      difference: '差',
      exclusion: '除外',
      hue: '色相',
      saturation: '彩度',
      color: 'カラー',
      luminosity: '輝度',
    },
  },
  zh: {
    effects: '效果与混合',
    addEffect: '添加效果',
    effect: (number) => `效果 ${String(number)}`,
    removeEffect: (number) => `移除效果 ${String(number)}`,
    hideEffect: (number) => `隐藏效果 ${String(number)}`,
    raiseEffect: (number) => `将效果 ${String(number)} 上移`,
    effectKind: '种类',
    effectKinds: {
      shadow: '阴影',
      inner: '内阴影',
      blur: '图形模糊',
      backdrop: '背景模糊',
      glass: '玻璃',
      texture: '粗糙边缘',
    },
    effectGrows: '逐渐变化',
    effectUntil: '终点模糊',
    effectAngle: '角度',
    effectBend: '折射',
    effectDepth: '边缘宽度',
    effectLight: '光照强度',
    effectRough: '粗糙度',
    effectGrain: '颗粒大小',
    effectSpread: '扩展',
    effectBlur: '模糊',
    mix: '与下方的混合',
    mixes: {
      normal: '正常',
      multiply: '正片叠底',
      screen: '滤色',
      overlay: '叠加',
      darken: '变暗',
      lighten: '变亮',
      'color-dodge': '颜色减淡',
      'color-burn': '颜色加深',
      'hard-light': '强光',
      'soft-light': '柔光',
      difference: '差值',
      exclusion: '排除',
      hue: '色相',
      saturation: '饱和度',
      color: '颜色',
      luminosity: '明度',
    },
  },
};
