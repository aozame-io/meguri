/** The words around the editor, which has its own. */
export type FlowWords = {
  save: string;
  unsaved: string;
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
  /** The stories no longer show a screen that somebody has worked with. */
  out: string;
};

const en: FlowWords = {
  save: 'Save',
  unsaved: 'Not saved yet',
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
  out: 'The stories no longer show this screen.',
};
const ja: FlowWords = {
  save: '保存',
  unsaved: '未保存の変更があります',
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
  out: 'この画面は、いまのストーリーには出てきません。',
};
const zh: FlowWords = {
  save: '保存',
  unsaved: '有尚未保存的更改',
  changed: '文件已在别处被修改，因此无法保存这里的更改。点按“显示文件内容”会丢弃在这里的更改。',
  failed: '无法保存。运行目录的终端中可能有原因说明。',
  showFile: '显示文件内容',
  plays: '交互流程',
  playing: '正在运行交互…',
  unreadable: '无法读取已保存的图：',
  start: '起始',
  screen: (n) => `页面 ${String(n)}`,
  after: (name, until) => `${name}（第 ${String(until)} 步之后）`,
  out: '现在的 story 中已没有这个页面。',
};
export const wordsFor = (language: string): FlowWords =>
  language.startsWith('ja') ? ja : language.startsWith('zh') ? zh : en;
