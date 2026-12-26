/** The words of the window that makes a diagram of a text, in each language. */
export type FromTextWords = {
  /** The item of the File menu, and the title of the window. */
  fromText: string;
  fromTextHint: string;
  /** The name of the field for the text. */
  fromTextField: string;
  insert: string;
  /** The part of the format panel for what was made of a text. */
  madeOfText: string;
  /** The button there. */
  editItsText: string;
  /** The title of the window that it opens. */
  editText: string;
  editTextHint: string;
  applyText: string;
  cancel: string;
  /** The text is none of the kinds that are known. */
  unknownText: string;
  /** One line of it could not be read. */
  unreadLine: (line: number) => string;
};

export const FROM_TEXT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FromTextWords>> = {
  en: {
    fromText: 'Insert from text',
    fromTextHint:
      'A flowchart, state, class, entity relationship or sequence diagram of Mermaid, a diagram of PlantUML, CREATE TABLE of SQL, or a CSV table.',
    fromTextField: 'Text',
    insert: 'Insert',
    madeOfText: 'Made from a text',
    editItsText: 'Edit the text…',
    editText: 'Edit the text',
    editTextHint:
      'What the text says differently is changed in the diagram. The rest stays as you made it, but shapes are laid out again when their sizes or places change.',
    applyText: 'Apply',
    cancel: 'Cancel',
    unknownText:
      'This is none of these diagrams of Mermaid or PlantUML, no CREATE TABLE of SQL and no CSV table with rows.',
    unreadLine: (line) => `Line ${String(line)} could not be read.`,
  },
  ja: {
    fromText: 'テキストから図を作る',
    fromTextHint:
      'Mermaid のフローチャート、状態遷移図、クラス図、ER 図、シーケンス図、PlantUML の図、SQL の CREATE TABLE、CSV の表のどれかを貼り付けてください。',
    fromTextField: 'テキスト',
    insert: '図に入れる',
    madeOfText: 'テキストから作った図',
    editItsText: 'テキストを直す…',
    editText: 'テキストを直す',
    editTextHint:
      'テキストで変えたところだけが図に反映され、手で変えた色などは残ります。図形の大きさや並びが変わるときは、全体を並べ直します。',
    applyText: '反映',
    cancel: 'キャンセル',
    unknownText:
      '対応している Mermaid と PlantUML の図、SQL の CREATE TABLE、行のある CSV の表のどれでもありません。',
    unreadLine: (line) => `${String(line)} 行目を読み取れませんでした。`,
  },
  zh: {
    fromText: '从文本生成图',
    fromTextHint:
      '请粘贴 Mermaid 的流程图、状态图、类图、ER 图或时序图，PlantUML 的图，SQL 的 CREATE TABLE 语句，或 CSV 表格。',
    fromTextField: '文本',
    insert: '插入',
    madeOfText: '由文本生成的图',
    editItsText: '编辑文本…',
    editText: '编辑文本',
    editTextHint:
      '只有文本中改动的部分会反映到图中，手动修改的颜色等会保留。图形的大小或排列发生变化时，会重新排列全部图形。',
    applyText: '应用',
    cancel: '取消',
    unknownText:
      '这既不是受支持的 Mermaid 或 PlantUML 图，也不是 SQL 的 CREATE TABLE 语句或有数据行的 CSV 表格。',
    unreadLine: (line) => `无法读取第 ${String(line)} 行。`,
  },
};
