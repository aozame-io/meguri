/** The words of the view of a project. */
import { projectWords, type ProjectWords } from '@meguri-dev/project';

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
  readonly nothingToMend: string;
  readonly nothingToMendText: string;
  readonly number: string;
  readonly what: string;
  readonly problem: string;
  readonly place: string;
  readonly noRequirements: string;
  readonly noRequirementsText: string;
  readonly none: string;
  readonly notBegun: string;
  readonly test: string;
  readonly all: string;
  readonly held: string;
  readonly notRun: string;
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
  links: 'From requirements to tests',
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
  nothingToMend: 'Nothing is missing',
  nothingToMendText: 'All that has begun is linked, and nothing is late.',
  number: 'Number',
  what: 'What',
  problem: 'What is wrong',
  place: 'File and line',
  noRequirements: 'No requirements yet',
  noRequirementsText: 'Write them into 要件一覧.csv, each with a number such as REQ-001.',
  none: 'None',
  notBegun: 'Not begun',
  test: 'Test',
  all: 'All',
  held: 'Held',
  notRun: 'Not run',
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
  links: '要件からテストまで',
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
  nothingToMend: '直すところはありません',
  nothingToMendText: '始まっている工程はすべてつながっていて、遅れもありません。',
  number: '番号',
  what: '内容',
  problem: '直すところ',
  place: 'ファイルと行',
  noRequirements: 'まだ要件がありません',
  noRequirementsText: '要件一覧.csv に、REQ-001 のような番号を付けて書いてください。',
  none: 'なし',
  notBegun: 'まだ',
  test: 'テスト',
  all: '項目',
  held: '保留',
  notRun: '未実施',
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
  links: '从需求到测试',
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
  nothingToMend: '没有待处理的内容',
  nothingToMendText: '已开始的阶段都已关联，也没有延误。',
  number: '编号',
  what: '内容',
  problem: '待处理',
  place: '文件和行',
  noRequirements: '还没有需求',
  noRequirementsText: '请在 要件一覧.csv 中填写，并加上 REQ-001 这样的编号。',
  none: '无',
  notBegun: '未开始',
  test: '测试',
  all: '项目',
  held: '搁置',
  notRun: '未执行',
  bugs: '发现的缺陷',
  perSize: (count) => `每千行 ${count}`,
  aboutSize: '在 プロジェクト.md 中写上“規模: 12”（千行）这样的一行，还会显示每千行的数量。',
};
export const viewWordsIn = (language: Language): ProjectViewWords =>
  ({ en, ja, 'zh-Hans': zh })[language];
