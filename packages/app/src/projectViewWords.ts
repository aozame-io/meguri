/** The words of the view of a project. */
import { projectWords, type ProjectWords } from '@meguri-dev/project';

import type { NotWritten } from './projectTable';
import type { Language } from './words';

export type ProjectViewWords = ProjectWords & {
  readonly back: string;
  readonly notRead: string;
  readonly refused: string;
  /** Some of the files may be there. */
  readonly notWritten: string;
  readonly begin: string;
  readonly beginTitle: string;
  readonly beginText: string;
  /** In a browser that only gives a copy of the folder. */
  readonly onlyCopy: string;
  readonly willWrite: string;
  readonly views: string;
  readonly progress: string;
  readonly toMend: (count: number) => string;
  readonly links: string;
  readonly quality: string;
  readonly done: string;
  readonly planned: (part: string) => string;
  readonly designed: string;
  readonly tested: string;
  readonly openReviews: string;
  readonly openIssues: string;
  readonly phase: string;
  readonly days: string;
  readonly points: string;
  readonly schedule: string;
  readonly noDays: string;
  readonly howToMove: string;
  readonly moved: (id: string, days: string) => string;
  readonly takeBack: string;
  readonly notMoved: Readonly<Record<NotWritten, string>>;
  /** The same for what something comes from. */
  readonly notLinked: Readonly<Record<NotWritten, string>>;
  readonly asTable: string;
  readonly asTree: string;
  readonly onlyOpen: string;
  readonly nothingOpen: string;
  readonly toExcel: string;
  readonly link: (id: string, kind: string) => string;
  /** The title of what belongs to a requirement at a step. */
  readonly linksOf: (id: string, kind: string) => string;
  readonly aboutLinks: string;
  readonly throughOthers: string;
  readonly nothingYet: string;
  readonly seek: string;
  readonly openFile: string;
  readonly cancel: string;
  readonly close: string;
  readonly save: string;
  readonly nothingToMend: string;
  readonly nothingToMendText: string;
  readonly number: string;
  readonly what: string;
  readonly problem: string;
  readonly place: string;
  readonly noRequirements: string;
  readonly noRequirementsText: string;
  readonly test: string;
  readonly all: string;
  readonly bugs: string;
  readonly perSize: (count: string) => string;
  readonly aboutSize: string;
};

const en: ProjectViewWords = {
  ...projectWords.en,
  back: 'Back to the list',
  notRead: 'The documents in this folder could not be read.',
  refused: 'Nothing was written: the app was not allowed to change the folder.',
  notWritten:
    'Not all documents could be written. Try once more: those that are there stay as they are.',
  begin: 'Put the documents in',
  beginTitle: 'Begin a project in this folder',
  beginText:
    'Puts in the documents of a project that goes step by step, from the requirements to going live, in Japanese. They are plain Markdown and CSV files. Files that are there already stay as they are.',
  onlyCopy: 'This browser can read folders, but not write into them. Chrome and Edge can.',
  willWrite: 'What is put in',
  views: 'What is shown',
  progress: 'Progress',
  toMend: (count) => `To put right (${String(count)})`,
  links: 'Traceability (RTM)',
  quality: 'Tests and bugs',
  done: 'Done',
  planned: (part) => `${part} was planned by today`,
  designed: 'Requirements with a design',
  tested: 'Requirements with a test',
  openReviews: 'Open review findings',
  openIssues: 'Open issues',
  phase: 'Step',
  days: 'Planned days',
  points: 'Checklist',
  schedule: 'Schedule',
  noDays: 'It is shown here once the tasks in WBS.csv have days.',
  howToMove:
    'Pull a bar to move the task, or one of its ends. The days are written into the table. Press it to open its row.',
  moved: (id, days) => `${id} is planned for ${days} now.`,
  takeBack: 'Take it back',
  notMoved: {
    refused: 'Nothing was changed: the app was not allowed to write into the file.',
    changed: 'The file says something else by now. It was read again, and nothing was changed.',
    notWritten: 'The days could not be written into the file.',
  },
  notLinked: {
    refused: 'Not all was changed: the app was not allowed to write into the file.',
    changed:
      'A file says something else by now. They were read again: look once more at what is linked.',
    notWritten: 'This could not be written into the file.',
  },
  asTable: 'Table',
  asTree: 'Tree',
  onlyOpen: 'Only what is left to do',
  nothingOpen: 'Nothing is left to do',
  toExcel: 'Save for Excel',
  link: (id, kind) => `Link ${id}: ${kind}`,
  linksOf: (id, kind) => `${kind} of ${id}`,
  aboutLinks: 'What is ticked says in its own file that it comes from this requirement.',
  throughOthers: 'by way of a design',
  nothingYet: 'There is none yet. Write one into its file first, with a number.',
  seek: 'Search by number or name',
  openFile: 'Open',
  cancel: 'Cancel',
  close: 'Close',
  save: 'Save',
  nothingToMend: 'Nothing is missing',
  nothingToMendText: 'All that has begun is linked, and nothing is late.',
  number: 'Number',
  what: 'What',
  problem: 'What is wrong',
  place: 'File and line',
  noRequirements: 'No requirements yet',
  noRequirementsText: 'Write them into 要件一覧.csv, each with a number such as REQ-001.',
  test: 'Test',
  all: 'All',
  bugs: 'Bugs found',
  perSize: (count) => `${count} per 1,000 lines`,
  aboutSize:
    'With a line such as “規模: 12” (thousands of lines) in プロジェクト.md, it also says how many there are per 1,000 lines.',
};
const ja: ProjectViewWords = {
  ...projectWords.ja,
  back: '一覧に戻る',
  notRead: 'このフォルダーの資料を読めませんでした。',
  refused: 'フォルダーへの書き込みが許可されなかったので、何も入れていません。',
  notWritten: '一部の資料を書き込めませんでした。もう一度押すと、足りないものだけを入れます。',
  begin: '資料を入れる',
  beginTitle: 'このフォルダーでプロジェクトを始める',
  beginText:
    '要件定義から移行まで、工程ごとの資料のひな形を入れます。どれも普通の Markdown と CSV のファイルです。すでにあるファイルは変えません。',
  onlyCopy:
    'このブラウザーは、フォルダーを読むだけで書き込めません。Chrome か Edge で開くと入れられます。',
  willWrite: '入れるもの',
  views: '表示',
  progress: '進み具合',
  toMend: (count) => `直すところ（${String(count)}）`,
  links: '要件の対応表（RTM）',
  quality: 'テストとバグ',
  done: '全体の進み',
  planned: (part) => `今日までの予定は ${part}`,
  designed: '設計のある要件',
  tested: 'テストのある要件',
  openReviews: '残っているレビューの指摘',
  openIssues: '残っている課題',
  phase: '工程',
  days: '予定',
  points: '完了の判定',
  schedule: '日程',
  noDays: 'WBS.csv の作業に予定の日付を入れると、ここに表示します。',
  howToMove:
    '棒を左右に動かすと作業が、端を引っ張ると始まりか終わりの日が変わり、表に書き込まれます。押すと、その行を開きます。',
  moved: (id, days) => `${id} の予定を ${days} に変えました。`,
  takeBack: '元に戻す',
  notMoved: {
    refused: 'ファイルへの書き込みが許可されなかったので、何も変えていません。',
    changed: 'ファイルの内容がほかで変わっていたので、読み直しました。予定は変えていません。',
    notWritten: 'ファイルに日付を書き込めませんでした。',
  },
  notLinked: {
    refused: 'ファイルへの書き込みが許可されなかったので、変えていないものがあります。',
    changed:
      'ファイルの内容がほかで変わっていたので、読み直しました。つながりをもう一度確かめてください。',
    notWritten: 'ファイルに書き込めませんでした。',
  },
  asTable: '表',
  asTree: 'ツリー',
  onlyOpen: '残りのある要件だけ',
  nothingOpen: '残りはありません',
  toExcel: 'Excel 用に保存',
  link: (id, kind) => `${id} の${kind}をつなぐ`,
  linksOf: (id, kind) => `${id} の${kind}`,
  aboutLinks: 'チェックを付けたもののファイルに、この要件を元にしていると書き込みます。',
  throughOthers: '設計を通してつながっています',
  nothingYet: 'まだ 1 つもありません。先に、番号を付けてファイルに書いてください。',
  seek: '番号か名前で探す',
  openFile: '開く',
  cancel: 'キャンセル',
  close: '閉じる',
  save: '保存',
  nothingToMend: '直すところはありません',
  nothingToMendText: '始まっている工程はすべてつながっていて、遅れもありません。',
  number: '番号',
  what: '内容',
  problem: '直すところ',
  place: 'ファイルと行',
  noRequirements: 'まだ要件がありません',
  noRequirementsText: '要件一覧.csv に、REQ-001 のような番号を付けて書いてください。',
  test: 'テスト',
  all: '項目',
  bugs: '見つけたバグ',
  perSize: (count) => `千行あたり ${count}`,
  aboutSize:
    'プロジェクト.md に「規模: 12」（千行）のような行を書くと、千行あたりの件数も表示します。',
};
const zh: ProjectViewWords = {
  ...projectWords.zh,
  back: '返回列表',
  notRead: '无法读取此文件夹中的文档。',
  refused: '未获得写入文件夹的许可，没有放入任何文件。',
  notWritten: '部分文档未能写入。再试一次时，只会放入缺少的文件。',
  begin: '放入文档',
  beginTitle: '在此文件夹中开始项目',
  beginText:
    '放入从需求定义到上线各阶段的日文文档模板。它们都是普通的 Markdown 和 CSV 文件。已有的文件不会改变。',
  onlyCopy: '此浏览器只能读取文件夹，不能写入。请使用 Chrome 或 Edge。',
  willWrite: '将放入的文件',
  views: '显示内容',
  progress: '进度',
  toMend: (count) => `待处理（${String(count)}）`,
  links: '需求追溯矩阵（RTM）',
  quality: '测试与缺陷',
  done: '总体进度',
  planned: (part) => `截至今天的计划为 ${part}`,
  designed: '已有设计的需求',
  tested: '已有测试的需求',
  openReviews: '未解决的评审意见',
  openIssues: '未解决的问题',
  phase: '阶段',
  days: '计划日期',
  points: '完成判定',
  schedule: '日程',
  noDays: '在 WBS.csv 中填写任务的计划日期后，将显示在这里。',
  howToMove:
    '左右拖动条形可移动任务，拖动两端可更改开始或结束日期，更改会写入表格。按一下可打开对应的行。',
  moved: (id, days) => `已将 ${id} 的计划改为 ${days}。`,
  takeBack: '撤销',
  notMoved: {
    refused: '未获得写入文件的许可，没有更改任何内容。',
    changed: '文件已在别处更改，现已重新读取。计划没有更改。',
    notWritten: '未能将日期写入文件。',
  },
  notLinked: {
    refused: '未获得写入文件的许可，部分内容没有更改。',
    changed: '文件已在别处更改，现已重新读取。请再次确认关联。',
    notWritten: '未能写入文件。',
  },
  asTable: '表格',
  asTree: '树形图',
  onlyOpen: '仅显示有剩余事项的需求',
  nothingOpen: '没有剩余事项',
  toExcel: '保存为 Excel',
  link: (id, kind) => `关联 ${id} 的${kind}`,
  linksOf: (id, kind) => `${id} 的${kind}`,
  aboutLinks: '勾选后，会在对应的文件中写明来源于此需求。',
  throughOthers: '通过设计关联',
  nothingYet: '还没有内容。请先在文件中写入并加上编号。',
  seek: '按编号或名称查找',
  openFile: '打开',
  cancel: '取消',
  close: '关闭',
  save: '保存',
  nothingToMend: '没有待处理的内容',
  nothingToMendText: '已开始的阶段都已关联，也没有延误。',
  number: '编号',
  what: '内容',
  problem: '待处理',
  place: '文件和行',
  noRequirements: '还没有需求',
  noRequirementsText: '请在 要件一覧.csv 中填写，并加上 REQ-001 这样的编号。',
  test: '测试',
  all: '项目',
  bugs: '发现的缺陷',
  perSize: (count) => `每千行 ${count}`,
  aboutSize: '在 プロジェクト.md 中写上“規模: 12”（千行）这样的一行，还会显示每千行的数量。',
};
export const viewWordsIn = (language: Language): ProjectViewWords =>
  ({ en, ja, 'zh-Hans': zh })[language];
