/** The words around the editor, which has its own. */
export type FlowWords = {
  save: string;
  unsaved: string;
  /** Where nothing can be saved. */
  trial: string;
  /** Somebody else has changed the file. */
  changed: string;
  failed: string;
  showFile: string;
  /** The title over what play functions do. */
  plays: string;
  playing: string;
  /** The file beside the stories is none that can be read. */
  unreadable: string;
  start: string;
  screen: (n: number) => string;
  /** A story after some of its interactions. */
  after: (name: string, until: number) => string;
  /** The name of the list with the components of the catalog itself. */
  here: string;
  /** The stories no longer show a screen that somebody has worked with. */
  out: string;
  scenario: string;
  allScenarios: string;
  /** The screens and moves in words, below the drawing. */
  list: string;
  move: (to: string, label: string) => string;
  noStory: string;
  unknownStory: (id: string) => string;
  storyOf: (screen: string) => string;
  playFailed: (name: string, error: string) => string;
  /** What follows from that for the diagram. */
  playsMissing: string;
};

const en: FlowWords = {
  save: 'Save',
  unsaved: 'Not saved yet',
  trial: 'Try it out: nothing that you change here is saved.',
  changed:
    'The file was changed somewhere else, so what you did here cannot be saved. “Show the file” drops what you did here.',
  failed: 'It could not be saved. The terminal of the catalog may say why.',
  showFile: 'Show the file',
  plays: 'Interaction flow',
  playing: 'Playing the interactions…',
  unreadable: 'The saved diagram cannot be read:',
  start: 'Start',
  screen: (n) => `Screen ${String(n)}`,
  after: (name, until) => `${name}, step ${String(until)}`,
  here: 'This catalog',
  out: 'The stories no longer show this screen.',
  scenario: 'Scenario',
  allScenarios: 'All scenarios',
  list: 'Screens and moves as a list',
  move: (to, label) => (label === '' ? `To ${to}` : `To ${to}: ${label}`),
  noStory: 'No story yet',
  unknownStory: (id) => `There is no story “${id}”`,
  storyOf: (screen) => `Story of ${screen}`,
  playFailed: (name, error) => `The play function of “${name}” failed: ${error}`,
  playsMissing: 'The screens after that are missing until it passes. Their places are kept.',
};
const ja: FlowWords = {
  save: '保存',
  unsaved: '未保存の変更があります',
  trial: 'お試し用です。ここでの変更は保存されません。',
  changed:
    'ファイルがほかの場所で変更されたため、ここでの変更は保存できません。「ファイルの内容を表示」を押すと、ここでの変更は消えます。',
  failed: '保存できませんでした。カタログを動かしているターミナルに理由が出ていることがあります。',
  showFile: 'ファイルの内容を表示',
  plays: '操作の流れ',
  playing: 'インタラクションを再生しています…',
  unreadable: '保存された図を読めません：',
  start: '最初',
  screen: (n) => `画面 ${String(n)}`,
  after: (name, until) => `${name}（${String(until)} 番目の操作のあと）`,
  here: 'このカタログ',
  out: 'この画面は、いまのストーリーには出てきません。',
  scenario: 'シナリオ',
  allScenarios: 'すべてのシナリオ',
  list: '画面と遷移の一覧',
  move: (to, label) => (label === '' ? `${to}へ` : `${to}へ：${label}`),
  noStory: 'ストーリーはまだありません',
  unknownStory: (id) => `ストーリー「${id}」がありません`,
  storyOf: (screen) => `${screen}のストーリー`,
  playFailed: (name, error) => `「${name}」の play 関数が失敗しました：${error}`,
  playsMissing: '直るまで、その先の画面は図に出ません。置いた場所は覚えています。',
};
const zh: FlowWords = {
  save: '保存',
  unsaved: '有尚未保存的更改',
  trial: '这里仅供试用，所做的更改不会保存。',
  changed: '文件已在别处被修改，因此无法保存这里的更改。点按“显示文件内容”会丢弃在这里的更改。',
  failed: '无法保存。运行目录的终端中可能有原因说明。',
  showFile: '显示文件内容',
  plays: '交互流程',
  playing: '正在运行交互…',
  unreadable: '无法读取已保存的图：',
  start: '起始',
  screen: (n) => `页面 ${String(n)}`,
  after: (name, until) => `${name}（第 ${String(until)} 步之后）`,
  here: '此目录',
  out: '现在的 story 中已没有这个页面。',
  scenario: '场景',
  allScenarios: '全部场景',
  list: '页面与跳转列表',
  move: (to, label) => (label === '' ? `到 ${to}` : `到 ${to}：${label}`),
  noStory: '尚无 story',
  unknownStory: (id) => `没有 story“${id}”`,
  storyOf: (screen) => `${screen}的 story`,
  playFailed: (name, error) => `“${name}”的 play 函数失败：${error}`,
  playsMissing: '修复之前，图中不会显示之后的页面。它们的位置会保留。',
};
export const wordsFor = (language: string): FlowWords =>
  language.startsWith('ja') ? ja : language.startsWith('zh') ? zh : en;
