/** The words of the earlier states of a drawing. */
import type { Reason } from './history';

export type HistoryWords = {
  readonly backToDrawing: string;
  readonly restore: string;
  /** The two ways to look at an earlier state. */
  readonly lookAt: string;
  readonly asItWas: string;
  readonly sinceThen: string;
  /** Why a state was kept. */
  readonly reasons: Readonly<Record<Reason, string>>;
  readonly noHistory: string;
  readonly noHistoryText: string;
  /** Below the list. */
  readonly aboutHistory: string;
  readonly notRead: string;
};

const en: HistoryWords = {
  backToDrawing: 'Back to the drawing',
  restore: 'Go back to this state',
  lookAt: 'What is shown',
  asItWas: 'As it was',
  sinceThen: 'Changed since then',
  reasons: { cut: 'Before much was deleted', back: 'Before going back' },
  noHistory: 'No earlier states yet',
  noHistoryText: 'While you draw, the app keeps the states on the way here by itself.',
  aboutHistory:
    'It is only in this browser. The older the states are, the fewer of them stay. The state of now is kept too when you go back.',
  notRead: 'This state could not be read.',
};
const ja: HistoryWords = {
  backToDrawing: '図に戻る',
  restore: 'この状態に戻す',
  lookAt: '表示',
  asItWas: 'この時の図',
  sinceThen: '今との違い',
  reasons: { cut: 'たくさん消す前', back: '戻す前' },
  noHistory: 'まだ履歴はありません',
  noHistoryText: '図を描いていると、途中の状態が自動でここに残ります。',
  aboutHistory:
    '履歴はこのブラウザーにだけあります。古いものほど、間を空けて残します。前の状態に戻しても、今の図は履歴に残ります。',
  notRead: 'この状態を読み取れませんでした。',
};
const zh: HistoryWords = {
  backToDrawing: '返回图表',
  restore: '恢复到此状态',
  lookAt: '显示内容',
  asItWas: '当时的图',
  sinceThen: '与现在的差异',
  reasons: { cut: '大量删除之前', back: '恢复之前' },
  noHistory: '还没有历史记录',
  noHistoryText: '绘制时，途中的状态会自动保留在这里。',
  aboutHistory:
    '历史记录只保存在此浏览器中。时间越久，保留得越少。恢复到以前的状态时，现在的图也会保留在历史记录中。',
  notRead: '无法读取此状态。',
};
export const historyWords = { en, ja, 'zh-Hans': zh };
