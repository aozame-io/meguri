/** What the editor says about how the drawing is looked at: the panels out of the way, and what is hard to read. */
import type { Readable, SeenAs } from '@meguri-dev/core/internal';

export type SightWords = {
  hidePanels: string;
  showPanels: string;
  /** The items for the other ways to see the drawing, and the one back from them. */
  seeAs: Readonly<Record<SeenAs, string>>;
  seePlain: string;
  selectOthers: string;
  /** The same part of other frames and variants. */
  selectMatching: string;
  /** The list of colors that are nearly those of a style. */
  strayColors: string;
  strayColor: (color: string, style: string, count: number) => string;
  styleStrays: string;
  /** How far an arrow key moves something. */
  nudgeBy: string;
  /** How the hand draws. */
  onlyPen: string;
  brush: string;
  brushWidth: string;
  brushPressure: string;
  nudgeWithShift: string;
  contrast: string;
  /** How well it can be read, by the guidelines for the web. */
  contrastIs: Readonly<Record<Readable, string>>;
  makeLegible: string;
  /** The list of the texts that are hard to read. */
  faintTexts: string;
  faintText: (text: string, ratio: string) => string;
  makeAllLegible: string;
};

export const SIGHT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', SightWords>> = {
  en: {
    hidePanels: 'Hide the panels',
    showPanels: 'Show the panels',
    seeAs: { outlines: 'Show only the outlines', dots: 'Show the pixels' },
    seePlain: 'Show it as it is',
    selectMatching: 'Select the same part everywhere',
    strayColors: 'Nearly a style',
    strayColor: (color, style, count) => `${color} → ${style} (${String(count)}×)`,
    styleStrays: 'Use the styles for all',
    selectOthers: 'Select the others',
    onlyPen: 'Only the pen draws, fingers move the sheet',
    brush: 'Brush',
    brushWidth: 'Width of the brush',
    brushPressure: 'Effect of the pressure',
    nudgeBy: 'Arrow keys move by',
    nudgeWithShift: 'With Shift',
    contrast: 'Contrast',
    contrastIs: { AAA: 'AAA', AA: 'AA', low: 'Hard to read' },
    makeLegible: 'Fix the color',
    faintTexts: 'Hard to read',
    faintText: (text, ratio) => `${text} (${ratio})`,
    makeAllLegible: 'Fix all colors',
  },
  ja: {
    hidePanels: 'パネルを隠す',
    showPanels: 'パネルを表示',
    seeAs: { outlines: '輪郭の線だけを表示', dots: 'ピクセルで表示' },
    seePlain: 'ふつうの表示に戻す',
    selectMatching: 'ほかのフレームや種類の同じ部分も選ぶ',
    strayColors: 'スタイルに近い色',
    strayColor: (color, style, count) => `${color} → ${style}（${String(count)} か所）`,
    styleStrays: '全部スタイルに合わせる',
    selectOthers: '選択を反転',
    onlyPen: 'ペンだけで描く（指は図を動かす）',
    brush: '筆',
    brushWidth: '筆の太さ',
    brushPressure: '筆圧の効き',
    nudgeBy: '矢印キーで動く幅',
    nudgeWithShift: 'Shift を押しながら',
    contrast: 'コントラスト',
    contrastIs: { AAA: 'AAA', AA: 'AA', low: '読みにくい' },
    makeLegible: '色を直す',
    faintTexts: '読みにくい文字',
    faintText: (text, ratio) => `${text}（${ratio}）`,
    makeAllLegible: '色をまとめて直す',
  },
  zh: {
    hidePanels: '隐藏面板',
    showPanels: '显示面板',
    seeAs: { outlines: '只显示轮廓', dots: '按像素显示' },
    seePlain: '恢复正常显示',
    selectMatching: '同时选中其他框架和变体中的相同部分',
    strayColors: '接近样式的颜色',
    strayColor: (color, style, count) => `${color} → ${style}（${String(count)} 处）`,
    styleStrays: '全部使用样式',
    selectOthers: '反选',
    onlyPen: '仅用笔绘制（手指移动画面）',
    brush: '画笔',
    brushWidth: '画笔粗细',
    brushPressure: '笔压的效果',
    nudgeBy: '方向键移动的距离',
    nudgeWithShift: '按住 Shift 时',
    contrast: '对比度',
    contrastIs: { AAA: 'AAA', AA: 'AA', low: '难以看清' },
    makeLegible: '修正颜色',
    faintTexts: '难以看清的文字',
    faintText: (text, ratio) => `${text}（${ratio}）`,
    makeAllLegible: '修正所有颜色',
  },
};
