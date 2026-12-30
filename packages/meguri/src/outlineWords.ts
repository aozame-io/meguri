/** The words for the list of what is on the page, in each language. */
export type OutlineWords = {
  /** The tabs of the panel on the left. */
  leftPanel: string;
  /** To who uses a finger, above the shapes. */
  holdToDrag: string;
  /** The tab with the list, and the list itself. */
  contents: string;
  /** The tab with real components: of the drawing, of catalogs and of kits. */
  assets: string;
  noContents: string;
  hideEntry: (name: string) => string;
  lockEntry: (name: string) => string;
  /** The field in place of a name. */
  nameEntry: (name: string) => string;
  /** What is done with the layers. */
  layerMenu: string;
  /** How the order is changed. */
  contentsHelp: string;
  findEntry: string;
  noEntry: string;
};

export const OUTLINE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', OutlineWords>> = {
  en: {
    leftPanel: 'What the panel shows',
    holdToDrag: 'Hold one for a moment to drag it onto the page.',
    contents: 'Contents',
    assets: 'Assets',
    noContents: 'There is nothing on the page yet.',
    hideEntry: (name) => `Hide “${name}”`,
    lockEntry: (name) => `Lock “${name}”`,
    nameEntry: (name) => `Name of “${name}”`,
    layerMenu: 'More for the layers',
    contentsHelp:
      'Drag a line, or press Alt and an arrow key, to change the order. Double-click a line, or press F2, to name it.',
    findEntry: 'Find by name',
    noEntry: 'Nothing has such a name.',
  },
  ja: {
    leftPanel: 'パネルに出すもの',
    holdToDrag: '長押しすると、ドラッグして図に置けます。',
    contents: '中身',
    assets: 'アセット',
    noContents: 'ページにはまだ何もありません。',
    hideEntry: (name) => `「${name}」を隠す`,
    lockEntry: (name) => `「${name}」をロック`,
    nameEntry: (name) => `「${name}」の名前`,
    layerMenu: 'レイヤーのメニュー',
    contentsHelp:
      '行をドラッグするか、Alt+上下の矢印キーで順番を変えられます。名前はダブルクリックか F2 で付けられます。',
    findEntry: '名前で探す',
    noEntry: 'その名前のものはありません。',
  },
  zh: {
    leftPanel: '面板显示的内容',
    holdToDrag: '长按后可以拖到图中。',
    contents: '内容',
    assets: '资源',
    noContents: '页面上还没有任何内容。',
    hideEntry: (name) => `隐藏“${name}”`,
    lockEntry: (name) => `锁定“${name}”`,
    nameEntry: (name) => `“${name}”的名称`,
    layerMenu: '图层菜单',
    contentsHelp: '拖动某一行，或按 Alt+上下箭头键，可以更改顺序。双击或按 F2 可以命名。',
    findEntry: '按名称查找',
    noEntry: '没有这个名称的内容。',
  },
};
