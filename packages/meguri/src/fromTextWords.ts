/** The words of the window that makes a diagram of a text, in each language. */
export type FromTextWords = {
  /** The item of the File menu, and the title of the window. */
  fromText: string;
  /** Other words the window for actions finds it by. */
  textFinds: string;
  fromTextHint: string;
  /** The name of the field for the text. */
  fromTextField: string;
  insert: string;
  /** The part of the format panel for what was made of a text. */
  madeOfText: string;
  /** The button there. */
  editItsText: string;
  /** The panel with the text beside the drawing, and the ways to it. */
  asText: string;
  asTextFinds: string;
  /** What is said of a text that also follows the drawing. */
  bothWays: string;
  /** The same for a text in a file of Markdown, which is all that is saved there. */
  bothWaysInMarkdown: string;
  /** What is said of one that does not. */
  oneWay: string;
  copyText: string;
  /** For a page with nothing on it. */
  startText: string;
  /** For a page that no text made. */
  makeText: string;
  makeTextHint: string;
  /** The same for the tables of a database, and what is said where there are none. */
  makeSql: string;
  makeEr: string;
  makeSqlHint: string;
  notInSql: string;
  /** Several diagrams on the page were made of a text, and none is chosen. */
  chooseTold: string;
  /** The window with the drawing as XML, and the item that opens it. */
  asXml: string;
  /** Holds the items of the menu that make or change a drawing by its text. */
  byText: string;
  xmlField: string;
  xmlHint: string;
  takeXml: string;
  /** The text in that window is no drawing. */
  unknownXml: string;
  /** What a text says that has no place in the drawing: `CHECK (2), VIEW (1)`. */
  leftOut: (what: string) => string;
  /** Tables that a key points to and that the text does not make. */
  noTables: (names: string) => string;
  cancel: string;
  /** The text is none of the kinds that are known. */
  unknownText: string;
  /** One line of it could not be read. */
  unreadLine: (line: number) => string;
  /** SQL that is still being typed breaks off there. */
  unfinishedLine: (line: number) => string;
};

export const FROM_TEXT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FromTextWords>> = {
  en: {
    fromText: 'Insert from text',
    textFinds:
      'Mermaid PlantUML SQL CREATE TABLE Drizzle ORM TypeScript DynamoDB MongoDB NoSQL CSV import database ER code',
    fromTextHint:
      'A diagram of Mermaid (a flowchart, a sequence, a timeline, a pie chart and more), a diagram of PlantUML, CREATE TABLE of SQL, a schema of Drizzle, a design for DynamoDB or MongoDB, or a CSV table.',
    fromTextField: 'Text',
    insert: 'Insert',
    madeOfText: 'Made from a text',
    editItsText: 'Edit the text',
    asText: 'Edit as text',
    asTextFinds: 'SQL CREATE TABLE Mermaid code source',
    bothWays:
      'The drawing follows what you type, and the text what you draw. Places, sizes and shadows are only in the drawing.',
    bothWaysInMarkdown:
      'The drawing follows what you type, and the text what you draw. Only this text is saved in the Markdown file: places, sizes and shadows are not.',
    oneWay:
      'The drawing follows what you type. What you change in the drawing does not come into this text.',
    copyText: 'Copy the text',
    startText:
      'There is nothing on this page yet. Begin with a text such as SQL or Mermaid, or draw first: what you draw can become a text too.',
    makeText: 'Make a text of this page',
    makeTextHint:
      'This page has no text yet. It can become a flowchart of Mermaid: all on the page goes into one group, and you can change the text or the drawing.',
    makeSql: 'Make SQL of the tables',
    makeEr: 'Make a Mermaid ER diagram of the tables',
    makeSqlHint:
      'The tables on this page can have their text here: SQL as PostgreSQL has it, or an ER diagram of Mermaid. The tables go into one group, and you can change the text or the drawing.',
    notInSql: 'There is no table on this page yet, or none with a name.',
    chooseTold: 'Choose one of the diagrams that were made from a text.',
    asXml: 'Edit as XML…',
    byText: 'Text and XML',
    xmlField: 'The drawing in the form of .drawio files',
    xmlHint:
      'All pages, as a .drawio file has them. A change there is one step that “Undo” takes back.',
    takeXml: 'Take the changes',
    unknownXml: 'This cannot be read as a drawing. A tag may not be closed.',
    noTables: (names) => `No line to ${names}: the text has no such table.`,
    leftOut: (what) =>
      `Not in the drawing: ${what}. They are missing when the tables are exported again.`,
    cancel: 'Cancel',
    unknownText:
      'This is none of these diagrams of Mermaid or PlantUML, no CREATE TABLE of SQL, no schema of Drizzle, no design for DynamoDB or MongoDB and no CSV table with rows.',
    unreadLine: (line) => `Line ${String(line)} could not be read.`,
    unfinishedLine: (line) =>
      `Line ${String(line)} is not finished yet. The drawing follows once it is.`,
  },
  ja: {
    fromText: 'テキストから図を作る',
    textFinds:
      'Mermaid マーメイド PlantUML SQL Drizzle ORM ドリズル DynamoDB MongoDB NoSQL CSV 読み込み 取り込み データベース ER 図 コード',
    fromTextHint:
      'Mermaid の図（フローチャート、シーケンス図、タイムライン、円グラフなど）、PlantUML の図、SQL の CREATE TABLE、Drizzle のスキーマ、DynamoDB と MongoDB の設計、CSV の表のどれかを貼り付けてください。',
    fromTextField: 'テキスト',
    insert: '図に入れる',
    madeOfText: 'テキストから作った図',
    editItsText: 'テキストを編集',
    asText: 'テキストで編集',
    asTextFinds: 'SQL Mermaid マーメイド コード ソース 編集',
    bothWays:
      'テキストを直すと図が変わり、図を直すとテキストも変わります。場所、大きさ、影は図にだけ残ります。',
    bothWaysInMarkdown:
      'テキストを直すと図が変わり、図を直すとテキストも変わります。Markdown のファイルに保存されるのは、このテキストだけです。場所、大きさ、影は保存されません。',
    oneWay: 'テキストを直すと図が変わります。図で変えたことは、このテキストには入りません。',
    copyText: 'テキストをコピー',
    startText:
      'このページにはまだ何もありません。SQL や Mermaid などのテキストを入れて始めてください。先に図を描いて、あとからテキストにすることもできます。',
    makeText: 'このページをテキストにする',
    makeTextHint:
      'このページにはまだテキストがありません。Mermaid のフローチャートにすると、ページの中身が 1 つのグループに入り、テキストからも図からも直せます。',
    makeSql: 'テーブルを SQL にする',
    makeEr: 'テーブルを Mermaid の ER 図にする',
    makeSqlHint:
      'このページのテーブルを、SQL（PostgreSQL の書き方）か Mermaid の ER 図にして、ここに表示できます。テーブルは 1 つのグループに入り、テキストからも図からも直せます。',
    notInSql:
      'このページには、SQL にできるテーブルがまだありません。名前のないテーブルは SQL にできません。',
    chooseTold: 'テキストから作った図のどれかを選んでください。',
    asXml: 'XML で編集…',
    byText: 'テキストで作る・編集',
    xmlField: '.drawio 形式の図',
    xmlHint:
      'すべてのページを .drawio ファイルと同じ形で表示します。変更は「元に戻す」1 回で取り消せます。',
    takeXml: '変更を反映する',
    unknownXml: '図として読めません。閉じていないタグがないか確かめてください。',
    noTables: (names) => `${names} というテーブルがテキストに無いので、線を引いていません。`,
    leftOut: (what) => `図に入らなかったもの: ${what}。テーブルを書き出しても出てきません。`,
    cancel: 'キャンセル',
    unknownText:
      '対応している Mermaid と PlantUML の図、SQL の CREATE TABLE、Drizzle のスキーマ、DynamoDB と MongoDB の設計、行のある CSV の表のどれでもありません。',
    unreadLine: (line) => `${String(line)} 行目を読み取れませんでした。`,
    unfinishedLine: (line) => `${String(line)} 行目がまだ途中です。書き終わると図が変わります。`,
  },
  zh: {
    fromText: '从文本生成图',
    textFinds: 'Mermaid PlantUML SQL Drizzle ORM DynamoDB MongoDB NoSQL CSV 导入 数据库 ER 图 代码',
    fromTextHint:
      '请粘贴 Mermaid 的图（流程图、时序图、时间线、饼图等），PlantUML 的图，SQL 的 CREATE TABLE 语句，Drizzle 的 schema，DynamoDB 或 MongoDB 的设计，或 CSV 表格。',
    fromTextField: '文本',
    insert: '插入',
    madeOfText: '由文本生成的图',
    editItsText: '编辑文本',
    asText: '用文本编辑',
    asTextFinds: 'SQL Mermaid 代码 源码 修改',
    bothWays: '修改文本，图会随之变化；修改图，文本也会随之变化。位置、大小和阴影只保留在图中。',
    bothWaysInMarkdown:
      '修改文本，图会随之变化；修改图，文本也会随之变化。Markdown 文件中只保存这段文本，不保存位置、大小和阴影。',
    oneWay: '修改文本，图会随之变化。在图上所做的修改不会写入这段文本。',
    copyText: '复制文本',
    startText: '此页面还没有内容。可以先输入 SQL 或 Mermaid 等文本，也可以先画图，之后再转为文本。',
    makeText: '把此页面转为文本',
    makeTextHint:
      '此页面还没有文本。转为 Mermaid 流程图后，页面内容会放入一个组，之后既可以修改文本，也可以修改图。',
    makeSql: '把表转为 SQL',
    makeEr: '把表转为 Mermaid 的 ER 图',
    makeSqlHint:
      '此页面的表可以转为 SQL（PostgreSQL 写法）或 Mermaid 的 ER 图，显示在这里。这些表会放入一个组，之后既可以修改文本，也可以修改图。',
    notInSql: '此页面还没有可以转为 SQL 的表。没有名称的表无法转为 SQL。',
    chooseTold: '请选择一个由文本生成的图。',
    asXml: '以 XML 编辑…',
    byText: '用文本创建或编辑',
    xmlField: '.drawio 格式的图表',
    xmlHint: '所有页面，与 .drawio 文件中的内容相同。所做的更改可以用一次“撤销”恢复。',
    takeXml: '应用更改',
    unknownXml: '无法读作图表。请检查是否有未闭合的标签。',
    noTables: (names) => `文本中没有名为 ${names} 的表，因此没有画连线。`,
    leftOut: (what) => `未包含在图中的内容：${what}。重新导出表时也不会出现。`,
    cancel: '取消',
    unknownText:
      '这既不是受支持的 Mermaid 或 PlantUML 图，也不是 SQL 的 CREATE TABLE 语句、Drizzle 的 schema、DynamoDB 或 MongoDB 的设计或有数据行的 CSV 表格。',
    unreadLine: (line) => `无法读取第 ${String(line)} 行。`,
    unfinishedLine: (line) => `第 ${String(line)} 行还没有写完。写完后图会随之变化。`,
  },
};
