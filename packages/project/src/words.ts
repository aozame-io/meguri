/** What is said of a project. The documents themselves are in Japanese, as this way of working is. */
import type { FindingKind, ProjectFinding } from './findings';
import type { Kind } from './items';

export type ProjectWords = {
  readonly kinds: Readonly<Record<Kind, string>>;
  /** With what it is about, such as numbers or a day. */
  readonly findings: Readonly<Record<FindingKind, (about: string) => string>>;
  /** The table that leads from the requirements to the tests. */
  readonly matrix: string;
  readonly requirement: string;
  readonly sort: string;
  readonly priority: string;
  /** What is still to be done for a requirement. */
  readonly left: string;
  readonly noDesign: string;
  readonly noTest: string;
  readonly none: string;
  readonly notBegun: string;
  readonly held: string;
  readonly notRun: string;
};

const en: ProjectWords = {
  kinds: {
    REQ: 'Requirements',
    BD: 'Basic design',
    DD: 'Detailed design',
    UT: 'Unit tests',
    IT: 'Integration tests',
    ST: 'System tests',
    AT: 'Acceptance tests',
    WBS: 'Tasks',
    RV: 'Review findings',
    IS: 'Issues',
  },
  findings: {
    double: (about) => `This number is taken already: ${about}`,
    unknown: (about) => `There is no ${about}`,
    dropped: (about) => `Comes from ${about}, which was dropped`,
    noDesign: () => 'No design for this requirement',
    noTest: () => 'No test for this',
    noSource: () => 'Does not say what it comes from',
    noIssue: () => 'Failed, and there is no issue for it',
    noDocument: (about) => `Done, but its document is not there: ${about}`,
    badDay: (about) => `No day of the calendar: ${about}`,
    badResult: (about) => `No result of a test: ${about}`,
    lateTask: (about) => `Should have been done by ${about}`,
    lateStart: (about) => `Should have begun on ${about}`,
    lateIssue: (about) => `Should have been settled by ${about}`,
  },
  matrix: 'Traceability matrix',
  requirement: 'Requirement',
  sort: 'Kind',
  priority: 'Priority',
  left: 'Left to do',
  noDesign: 'No design',
  noTest: 'No test',
  none: 'None',
  notBegun: 'Not begun',
  held: 'Held',
  notRun: 'Not run',
};
const ja: ProjectWords = {
  kinds: {
    REQ: '要件',
    BD: '基本設計',
    DD: '詳細設計',
    UT: '単体テスト',
    IT: '結合テスト',
    ST: '総合テスト',
    AT: '受け入れテスト',
    WBS: '作業',
    RV: 'レビューの指摘',
    IS: '課題',
  },
  findings: {
    double: (about) => `同じ番号がほかにもあります: ${about}`,
    unknown: (about) => `${about} が見つかりません`,
    dropped: (about) => `取り下げた ${about} を元にしています`,
    noDesign: () => 'この要件の設計がありません',
    noTest: () => 'これを確かめるテストがありません',
    noSource: () => '何を元にしたか書かれていません',
    noIssue: () => 'NG ですが、課題に載っていません',
    noDocument: (about) => `終わった作業ですが、成果物がありません: ${about}`,
    badDay: (about) => `日付として読めません: ${about}`,
    badResult: (about) => `テストの結果として読めません: ${about}`,
    lateTask: (about) => `${about} に終わる予定でした`,
    lateStart: (about) => `${about} に始まる予定でした`,
    lateIssue: (about) => `期限は ${about} でした`,
  },
  matrix: '要件の対応表',
  requirement: '要件',
  sort: '分類',
  priority: '優先度',
  left: '残り',
  noDesign: '設計なし',
  noTest: 'テストなし',
  none: 'なし',
  notBegun: 'まだ',
  held: '保留',
  notRun: '未実施',
};
const zh: ProjectWords = {
  kinds: {
    REQ: '需求',
    BD: '概要设计',
    DD: '详细设计',
    UT: '单元测试',
    IT: '集成测试',
    ST: '系统测试',
    AT: '验收测试',
    WBS: '任务',
    RV: '评审意见',
    IS: '问题',
  },
  findings: {
    double: (about) => `此编号已被使用：${about}`,
    unknown: (about) => `找不到 ${about}`,
    dropped: (about) => `来源 ${about} 已取消`,
    noDesign: () => '此需求没有对应的设计',
    noTest: () => '没有对应的测试',
    noSource: () => '没有写明来源',
    noIssue: () => '测试未通过，但没有登记问题',
    noDocument: (about) => `任务已完成，但缺少文档：${about}`,
    badDay: (about) => `无法识别的日期：${about}`,
    badResult: (about) => `无法识别的测试结果：${about}`,
    lateTask: (about) => `应于 ${about} 完成`,
    lateStart: (about) => `应于 ${about} 开始`,
    lateIssue: (about) => `期限为 ${about}`,
  },
  matrix: '需求追溯矩阵',
  requirement: '需求',
  sort: '分类',
  priority: '优先级',
  left: '剩余事项',
  noDesign: '没有设计',
  noTest: '没有测试',
  none: '无',
  notBegun: '未开始',
  held: '搁置',
  notRun: '未执行',
};
export const projectWords = { en, ja, zh };

export const sayFinding = ({ kind, about }: ProjectFinding, words: ProjectWords): string =>
  words.findings[kind](about);
