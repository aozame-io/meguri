/** The words for what a link does in the drawing, in each language. */
import type { StepKind } from './actionSteps';

export type ActionWords = {
  /** The link does something in the drawing, which is listed below. */
  linkActs: string;
  /** What a page does by itself while it is presented. */
  opening: string;
  openingHint: string;
  openingAgain: string;
  openingOff: string;
  tryOpening: string;
  /** The name of the list, and of one in it. */
  linkSteps: string;
  stepNumber: (number: number) => string;
  stepKinds: Readonly<Record<StepKind, string>>;
  /** What it is for. */
  stepFor: string;
  allThings: string;
  thingsWithTag: (tag: string) => string;
  severalThings: string;
  stepTime: string;
  stepOpacity: string;
  stepColor: string;
  styleKey: string;
  styleValue: string;
  withBefore: string;
  addStep: string;
  stepUp: (number: number) => string;
  removeStep: (number: number) => string;
};

export const ACTION_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ActionWords>> = {
  en: {
    linkActs: 'Do something here…',
    opening: 'When the page opens',
    openingHint: 'These steps go on by themselves while the page is presented.',
    openingAgain: 'Begin again at the end',
    openingOff: 'Pause these steps',
    tryOpening: 'Try it',
    linkSteps: 'What the link does',
    stepNumber: (number) => `Step ${String(number)}`,
    stepKinds: {
      highlight: 'Make stand out',
      toggle: 'Show or hide',
      show: 'Show',
      hide: 'Hide',
      fadeIn: 'Show slowly',
      fadeOut: 'Hide slowly',
      opacity: 'Set opacity',
      style: 'Change the look',
      scroll: 'Go to it',
      wait: 'Wait',
      next: 'Next page',
      previous: 'Page before',
    },
    stepFor: 'For',
    allThings: 'Everything',
    thingsWithTag: (tag) => `All with “${tag}”`,
    severalThings: 'As in the file',
    stepTime: 'How long',
    stepOpacity: 'Opacity',
    stepColor: 'Color around it',
    styleKey: 'What changes',
    styleValue: 'New value',
    withBefore: 'Together with the step before',
    addStep: 'Add a step',
    stepUp: (number) => `Move step ${String(number)} up`,
    removeStep: (number) => `Delete step ${String(number)}`,
  },
  ja: {
    linkActs: '図の中で動かす…',
    opening: 'ページを開いたときの動き',
    openingHint: '発表でこのページが出ると、順番に動きます。',
    openingAgain: '終わったら最初から繰り返す',
    openingOff: '今は動かさない',
    tryOpening: '試しに動かす',
    linkSteps: 'リンクの動作',
    stepNumber: (number) => `動作 ${String(number)}`,
    stepKinds: {
      highlight: '目立たせる',
      toggle: '出す・隠す',
      show: '出す',
      hide: '隠す',
      fadeIn: 'ゆっくり出す',
      fadeOut: 'ゆっくり隠す',
      opacity: '不透明度を変える',
      style: '見た目を変える',
      scroll: 'そこへ移る',
      wait: '待つ',
      next: '次のページ',
      previous: '前のページ',
    },
    stepFor: '対象',
    allThings: 'すべて',
    thingsWithTag: (tag) => `「${tag}」の付いたもの`,
    severalThings: 'ファイルのとおり',
    stepTime: '時間',
    stepOpacity: '不透明度',
    stepColor: '囲む色',
    styleKey: '変えるもの',
    styleValue: '新しい値',
    withBefore: '前の動作と同時に',
    addStep: '動作を足す',
    stepUp: (number) => `動作 ${String(number)} を上へ`,
    removeStep: (number) => `動作 ${String(number)} を削除`,
  },
  zh: {
    linkActs: '在图中执行动作…',
    opening: '打开页面时的动作',
    openingHint: '演示到此页面时，会按顺序自动进行。',
    openingAgain: '结束后从头重复',
    openingOff: '暂不播放',
    tryOpening: '试着播放',
    linkSteps: '链接的动作',
    stepNumber: (number) => `动作 ${String(number)}`,
    stepKinds: {
      highlight: '突出显示',
      toggle: '显示或隐藏',
      show: '显示',
      hide: '隐藏',
      fadeIn: '逐渐显示',
      fadeOut: '逐渐隐藏',
      opacity: '改变不透明度',
      style: '改变外观',
      scroll: '移到该处',
      wait: '等待',
      next: '下一页',
      previous: '上一页',
    },
    stepFor: '对象',
    allThings: '全部',
    thingsWithTag: (tag) => `带“${tag}”的对象`,
    severalThings: '按文件中的设置',
    stepTime: '时间',
    stepOpacity: '不透明度',
    stepColor: '周围的颜色',
    styleKey: '要改变的项',
    styleValue: '新的值',
    withBefore: '与上一个动作同时',
    addStep: '添加动作',
    stepUp: (number) => `将动作 ${String(number)} 上移`,
    removeStep: (number) => `删除动作 ${String(number)}`,
  },
};
