/** The words around the editor, which has its own. */
export type FlowWords = {
  save: string;
  unsaved: string;
  /** Somebody else has changed the file. */
  changed: string;
  failed: string;
  showFile: string;
};

const en: FlowWords = {
  save: 'Save',
  unsaved: 'Not saved yet',
  changed:
    'The file was changed somewhere else, so what you did here cannot be saved. “Show the file” drops what you did here.',
  failed: 'It could not be saved. The terminal of the catalog may say why.',
  showFile: 'Show the file',
};
const ja: FlowWords = {
  save: '保存',
  unsaved: '未保存の変更があります',
  changed:
    'ファイルがほかの場所で変更されたため、ここでの変更は保存できません。「ファイルの内容を表示」を押すと、ここでの変更は消えます。',
  failed: '保存できませんでした。カタログを動かしているターミナルに理由が出ていることがあります。',
  showFile: 'ファイルの内容を表示',
};
const zh: FlowWords = {
  save: '保存',
  unsaved: '有尚未保存的更改',
  changed: '文件已在别处被修改，因此无法保存这里的更改。点按“显示文件内容”会丢弃在这里的更改。',
  failed: '无法保存。运行目录的终端中可能有原因说明。',
  showFile: '显示文件内容',
};
export const wordsFor = (language: string): FlowWords =>
  language.startsWith('ja') ? ja : language.startsWith('zh') ? zh : en;
