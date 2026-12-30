/** The words for a file that another program, such as an AI, changed while it is open. */
export type OutsideWords = {
  /** For a moment beside the name. */
  readonly taken: string;
  /** Above the drawing. */
  readonly both: string;
  /** The button that shows what is not as it was, and the one that ends it. */
  readonly review: string;
  readonly reviewed: string;
};

const en: OutsideWords = {
  taken: 'Updated from the file',
  both: 'The file was changed by another program, and its changes are in the diagram now. Where you had changed the same, yours stayed. The other state is in the history.',
  review: 'See what changed',
  reviewed: 'Got it',
};
const ja: OutsideWords = {
  taken: 'ファイルの変更を反映しました',
  both: 'ファイルがほかのプログラムで変わったので、図に反映しました。同じ所を両方で変えていた分は、この画面の方を残しています。ファイルの方は「履歴」にあります。',
  review: '変わった所を見る',
  reviewed: '確認した',
};
const zh: OutsideWords = {
  taken: '已同步文件的更改',
  both: '文件被其他程序更改，更改已同步到图中。双方都改了的地方保留了此处的内容，文件中的状态可在“历史记录”中找到。',
  review: '查看更改之处',
  reviewed: '知道了',
};
export const outsideWords = { en, ja, zh };
