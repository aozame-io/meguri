/** The words of the window that plays the drawing, in each language. */
export type PlayWords = {
  /** The button in the bar, and the title of the window. */
  play: string;
  playBack: string;
  playRestart: string;
  /** The name of the buttons that lead to other screens. */
  playMoves: string;
  /** On a screen that leads nowhere. */
  playEnd: string;
  playClose: string;
};

export const PLAY_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PlayWords>> = {
  en: {
    play: 'Try the screens',
    playBack: 'Back',
    playRestart: 'Start again',
    playMoves: 'Go on to',
    playEnd: 'Nothing leads on from here.',
    playClose: 'Close',
  },
  ja: {
    play: '画面を試す',
    playBack: '戻る',
    playRestart: '最初から',
    playMoves: '次に進む',
    playEnd: 'ここから進む先はありません。',
    playClose: '閉じる',
  },
  zh: {
    play: '试用页面',
    playBack: '返回',
    playRestart: '重新开始',
    playMoves: '前往',
    playEnd: '从这里没有后续页面。',
    playClose: '关闭',
  },
};
