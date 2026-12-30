/** The words of the menu of the right button, and of the one for the page, in each language. */
import { FOLDER_WORDS, type FolderWords } from './folderWords';

export type MenuWords = FolderWords & {
  /** The name of the menu of the right button. */
  drawingMenu: string;
  editTextOf: string;
  openLink: string;
  cut: string;
  copy: string;
  paste: string;
  /** Copies where in the file it is, for the chat of an AI. */
  pointOut: string;
  /** Once it is copied. */
  pointedOut: string;
  copyLook: string;
  pasteLook: string;
  /** The look as the text of a `.drawio` file. */
  styleAsText: string;
  styleField: string;
  styleHint: string;
  takeStyle: string;
  /** A place on a shape that lines can be fixed to, where the menu was asked for. */
  addPort: string;
  removePort: string;
  resetPorts: string;
  /** Makes a shape as large as its text. */
  fitText: string;
  selectAll: string;
  selectShapes: string;
  selectLines: string;
  /** The container or the group that the chosen thing lies in. */
  selectHome: string;
  /** One more shape under the chosen one of a tree, and one beside it on the same shape. */
  addChild: string;
  addSibling: string;
  flipAcross: string;
  flipDown: string;
  /** The browser did not let the menu copy or paste. */
  noClipboard: string;
  /** The name of the menu for the page that is shown. */
  pageMenu: string;
  /** The tools that a narrow bar has no room for. */
  moreTools: string;
  moreDeeds: string;
  moreSettings: string;
  fewerSettings: string;
  /** What is among them, for a thing and for the page. */
  moreThing: string;
  morePage: string;
  duplicatePage: string;
  /** What a second one of a page is called at first. */
  copiedPage: (name: string) => string;
  pageBack: string;
  pageOn: string;
};

export const MENU_WORDS: Readonly<Record<'en' | 'ja' | 'zh', MenuWords>> = {
  en: {
    ...FOLDER_WORDS.en,
    drawingMenu: 'What to do here',
    editTextOf: 'Edit its text',
    openLink: 'Open the link',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste here',
    pointOut: 'Copy “here” for the AI',
    pointedOut: 'Copied. Paste it into the chat of the AI, and write what you want.',
    copyLook: 'Copy the look',
    pasteLook: 'Paste the look',
    styleAsText: 'Edit the look as text…',
    styleField: 'Look',
    styleHint:
      'A key and its value on each line, as in a .drawio file: fillColor=#fff2cc. With several shapes chosen, all of them get what you change.',
    takeStyle: 'Change the look',
    addPort: 'Add a connection point here',
    removePort: 'Remove this connection point',
    resetPorts: 'Reset the connection points',
    fitText: 'Make as large as the text',
    selectAll: 'Select everything',
    selectShapes: 'Select all shapes',
    selectLines: 'Select all lines',
    selectHome: 'Select the frame around it',
    addChild: 'Add a shape under it',
    addSibling: 'Add a shape beside it',
    flipAcross: 'Flip left and right',
    flipDown: 'Flip top and bottom',
    noClipboard:
      'The browser does not let this menu use the clipboard. Copy and paste with the keyboard instead: Ctrl+C and Ctrl+V, or ⌘C and ⌘V on a Mac.',
    pageMenu: 'More for this page',
    moreTools: 'More tools',
    moreDeeds: 'More…',
    moreSettings: 'More settings',
    fewerSettings: 'Fewer settings',
    moreThing: 'Effects, motion, links, exports and more',
    morePage: 'The step of the grid, the paper, styles and more',
    duplicatePage: 'Duplicate this page',
    copiedPage: (name) => `${name} (copy)`,
    pageBack: 'Move to the left',
    pageOn: 'Move to the right',
  },
  ja: {
    ...FOLDER_WORDS.ja,
    drawingMenu: 'ここでできること',
    editTextOf: '文字を書く',
    openLink: 'リンクを開く',
    cut: '切り取り',
    copy: 'コピー',
    paste: 'ここに貼り付け',
    pointOut: 'AI用に「ここ」をコピー',
    pointedOut: 'コピーしました。AIのチャットに貼って、続けてしてほしいことを書いてください。',
    copyLook: '見た目をコピー',
    pasteLook: '見た目を貼り付け',
    styleAsText: '見た目を文字で編集…',
    styleField: '見た目',
    styleHint:
      '1 行に 1 つ、.drawio ファイルと同じ「キー=値;」の形で書きます（例: fillColor=#fff2cc;）。いくつも選んでいるときは、変えた所が全部に付きます。',
    takeStyle: '見た目を変える',
    addPort: 'ここに線をつなぐ点を足す',
    removePort: 'この線をつなぐ点を消す',
    resetPorts: '線をつなぐ点を元に戻す',
    fitText: '文字に合わせた大きさにする',
    selectAll: 'すべて選ぶ',
    selectShapes: '図形をすべて選ぶ',
    selectLines: '線をすべて選ぶ',
    selectHome: '入っている枠を選ぶ',
    addChild: '下に図形を足す',
    addSibling: '横に並べて図形を足す',
    flipAcross: '左右を反転',
    flipDown: '上下を反転',
    noClipboard:
      'このメニューからのコピーと貼り付けを、ブラウザーが許可していません。キーボードの Ctrl+C と Ctrl+V（Mac では ⌘C と ⌘V）を使ってください。',
    pageMenu: 'このページのほかの操作',
    moreTools: 'ほかの道具',
    moreDeeds: 'ほかの操作…',
    moreSettings: 'ほかの設定',
    fewerSettings: 'ほかの設定を閉じる',
    moreThing: '効果、動き、リンク、書き出しなど',
    morePage: 'グリッドの間隔、用紙、スタイルなど',
    duplicatePage: 'このページを複製',
    copiedPage: (name) => `${name}のコピー`,
    pageBack: '左へ移動',
    pageOn: '右へ移動',
  },
  zh: {
    ...FOLDER_WORDS.zh,
    drawingMenu: '可在此处进行的操作',
    editTextOf: '编辑文字',
    openLink: '打开链接',
    cut: '剪切',
    copy: '复制',
    paste: '粘贴到此处',
    pointOut: '复制“这里”给 AI',
    pointedOut: '已复制。请粘贴到 AI 的对话中，再写下您的要求。',
    copyLook: '复制样式',
    pasteLook: '粘贴样式',
    styleAsText: '以文本编辑外观…',
    styleField: '外观',
    styleHint:
      '每行一项，写法与 .drawio 文件相同，例如 fillColor=#fff2cc; 选中多个图形时，改动会应用到全部。',
    takeStyle: '更改外观',
    addPort: '在此处添加连接点',
    removePort: '删除此连接点',
    resetPorts: '恢复默认连接点',
    fitText: '调整为文字的大小',
    selectAll: '全选',
    selectShapes: '选择所有图形',
    selectLines: '选择所有线',
    selectHome: '选择外面的框架',
    addChild: '在下级添加形状',
    addSibling: '在同级添加形状',
    flipAcross: '水平翻转',
    flipDown: '垂直翻转',
    noClipboard:
      '浏览器不允许此菜单使用剪贴板。请改用键盘：Ctrl+C 和 Ctrl+V（Mac 上为 ⌘C 和 ⌘V）。',
    pageMenu: '此页面的更多操作',
    moreTools: '更多工具',
    moreDeeds: '更多操作…',
    moreSettings: '更多设置',
    fewerSettings: '收起更多设置',
    moreThing: '效果、动作、链接、导出等',
    morePage: '网格间距、纸张、样式等',
    duplicatePage: '复制此页面',
    copiedPage: (name) => `${name} 副本`,
    pageBack: '向左移动',
    pageOn: '向右移动',
  },
};
