import type { Passage } from '@meguri-dev/core';
import type { PassageSide } from '@meguri-dev/core/internal';

/** The words of the window that plays the drawing, in each language. */
export type PlayWords = {
  /** The button in the bar, and the title of the window. */
  play: string;
  playBack: string;
  playRestart: string;
  /** The list of the ways through the screens, and the first in it. */
  playScenario: string;
  playAll: string;
  /** The name of the buttons that lead to other screens. */
  playMoves: string;
  /** On a screen that leads nowhere. */
  playEnd: string;
  /** What to do about that, for whoever can edit the drawing. */
  playHint: string;
  playClose: string;
  /** How the screen that a line leads to comes. */
  passage: string;
  passageAs: string;
  passages: Readonly<Record<Passage['as'] | 'none', string>>;
  passageFrom: string;
  /** The same field for what is laid over the last screen. */
  passageStands: string;
  passageSides: Readonly<Record<PassageSide | 'middle', string>>;
  passageTime: string;
};

export const PLAY_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PlayWords>> = {
  en: {
    play: 'Try the screens',
    playBack: 'Back',
    playRestart: 'Start again',
    playScenario: 'Scenario',
    playAll: 'All screens',
    playMoves: 'Go on to',
    playEnd: 'Nothing leads on from here.',
    playHint: 'Draw a line from a button to another screen, and a press on it leads there.',
    playClose: 'Close',
    passage: 'While you try the screens',
    passageAs: 'The next screen',
    passages: {
      none: 'Is there at once',
      fade: 'Fades in',
      push: 'Pushes the last one away',
      slide: 'Slides over the last one',
      over: 'Lies on the last one',
    },
    passageFrom: 'It comes from',
    passageStands: 'It stands',
    passageSides: {
      middle: 'In the middle',
      right: 'Right',
      left: 'Left',
      top: 'Top',
      bottom: 'Bottom',
    },
    passageTime: 'Takes',
  },
  ja: {
    play: '画面を試す',
    playBack: '戻る',
    playRestart: '最初から',
    playScenario: 'シナリオ',
    playAll: 'すべての画面',
    playMoves: '次に進む',
    playEnd: 'ここから進む先はありません。',
    playHint: 'ボタンからほかの画面へ線を引くと、押して進めるようになります。',
    playClose: '閉じる',
    passage: '画面を試すときの動き',
    passageAs: '次の画面の出方',
    passages: {
      none: 'すぐに切り替える',
      fade: 'ふわっと切り替える',
      push: '前の画面を押し出す',
      slide: '前の画面にかぶさる',
      over: '前の画面に重ねて出す',
    },
    passageFrom: '出てくる向き',
    passageStands: '出す場所',
    passageSides: { middle: '真ん中', right: '右', left: '左', top: '上', bottom: '下' },
    passageTime: 'かける時間',
  },
  zh: {
    play: '试用页面',
    playBack: '返回',
    playRestart: '重新开始',
    playScenario: '场景',
    playAll: '所有页面',
    playMoves: '前往',
    playEnd: '从这里没有后续页面。',
    playHint: '从按钮向其他页面画一条线，点按按钮即可前往。',
    playClose: '关闭',
    passage: '试用页面时的动画',
    passageAs: '下一页面的出现方式',
    passages: {
      none: '立即切换',
      fade: '淡入',
      push: '推开上一页面',
      slide: '滑动覆盖上一页面',
      over: '叠放在上一页面上',
    },
    passageFrom: '出现方向',
    passageStands: '显示位置',
    passageSides: { middle: '中间', right: '右', left: '左', top: '上', bottom: '下' },
    passageTime: '用时',
  },
};
