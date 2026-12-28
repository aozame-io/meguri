/** The two languages of this app: that of the address (`?lang=ja`), or else of the browser. */
const asked = new URLSearchParams(location.search).get('lang') ?? navigator.language;
export const lang = asked.startsWith('ja') ? 'ja' : 'en';

export const say = (en: string, ja: string): string => (lang === 'ja' ? ja : en);

export const CHOOSE = say('Choose', '選んでください');
export const OPEN = say('Open', '開く');
export const EDIT = say('Edit', '編集');
export const DELETE = say('Delete', '削除');
export const BACK = say('Back', '戻る');
export const YES = say('Yes', 'はい');
export const NO = say('No', 'いいえ');
/** For who hears the drawing instead of seeing it. */
export const CANVAS_WORDS = {
  help: say(
    'Enter chooses the first item, Tab the next one. The arrow keys move it, letters change its text, and Delete takes it away. Escape lets go of it.',
    'Enter で最初のもの、Tab で次のものを選びます。矢印キーで動かし、文字を打つと文を書き換え、Delete で消します。Escape で選択を外します。',
  ),
  typing: say('Text', '文字'),
  back: say('Back to the drawing', '図に戻る'),
};
export const PLACE_NAMES = {
  board: say('Boards', 'ボード'),
  database: 'DB',
  flow: say('Flows', 'フロー'),
};
export const NOTHING = say('There is nothing to show yet.', 'まだ表示するデータがありません。');
export const NEW = say('New', '新規作成');
/** For the title of what can be renamed where it stands. */
export const NAME = say('Name', '名前');
