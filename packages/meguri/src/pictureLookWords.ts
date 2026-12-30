/** The words of the window that makes a picture of the page, or a file with all of them. */
export type PictureLookWords = {
  /** The item of the menu, and the name of the window. It names some kinds, so that a search for them finds it. */
  exportWith: string;
  /** Holds the kinds of files that a drawing can be opened from again. */
  downloadAs: string;
  /** What is in a file of that kind. */
  htmlHolds: string;
  /** The same for the screens as a page of the web. */
  siteHolds: string;
  /** The same for the code of a component. */
  reactHolds: string;
  copyCode: string;
  codeCopied: string;
  /** Over all that few need to set. */
  pictureSettings: string;
  /** Among the colors: light or dark, as the screen on which it is opened. */
  readerPage: string;
  fileKind: string;
  pictureOf: string;
  wholePage: string;
  onlyChosen: string;
  /** How many pixels stand for one of the drawing. */
  pictureScale: string;
  margin: string;
  behind: string;
  asThePage: string;
  transparent: string;
  colorsFor: string;
  lightPage: string;
  darkPage: string;
  /** Puts the drawing itself into the picture. */
  canEdit: string;
  preview: string;
  pictureSize: (width: number, height: number) => string;
  download: string;
  withGrid: string;
  /** Of a JPEG or a WebP. */
  quality: string;
};

export const PICTURE_LOOK_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PictureLookWords>> = {
  en: {
    exportWith: 'Export (PNG, SVG, HTML)…',
    downloadAs: 'Download as a file',
    htmlHolds:
      'A small file for those who only look: it opens in any browser, with all pages, zoom, search and links.',
    siteHolds:
      'The screens of this page as a ZIP: open index.html, and they go on when you press them. The code is there to be read and built on.',
    reactHolds:
      'Code for an app that is made with React: put the file into it, and use it as a component. Nothing else is needed.',
    copyCode: 'Copy the code',
    codeCopied: 'Copied',
    pictureSettings: 'More settings',
    readerPage: 'The screen of the reader',
    fileKind: 'File',
    pictureOf: 'Shows',
    wholePage: 'The whole page',
    onlyChosen: 'What is chosen',
    pictureScale: 'Size',
    margin: 'Margin',
    behind: 'Behind it',
    asThePage: 'As the page',
    transparent: 'Transparent',
    colorsFor: 'Colors for',
    lightPage: 'White paper',
    darkPage: 'A dark page',
    canEdit: 'Can be opened and edited again',
    preview: 'Preview',
    pictureSize: (width, height) => `${String(width)} × ${String(height)} px`,
    download: 'Download',
    withGrid: 'Draw the grid',
    quality: 'Quality',
  },
  ja: {
    exportWith: '書き出す（PNG、SVG、HTML など）…',
    downloadAs: 'ファイルでダウンロード',
    htmlHolds:
      '見てもらうだけの軽いファイルです。どのブラウザーでも開けて、拡大、文字の検索、ページの切り替え、リンクが使えます。',
    siteHolds:
      'このページの画面が ZIP に入ります。index.html を開くと、押して画面を進められます。そのまま続きを書けるコードです。',
    reactHolds:
      'React で作ったアプリに置くコードです。ファイルを入れて、部品として使います。ほかに入れるものはありません。',
    copyCode: 'コードをコピー',
    codeCopied: 'コピーしました',
    pictureSettings: '細かい設定',
    readerPage: '見る人に合わせる',
    fileKind: 'ファイル',
    pictureOf: '写すもの',
    wholePage: 'ページ全体',
    onlyChosen: '選んだものだけ',
    pictureScale: '大きさ',
    margin: '余白',
    behind: '背景',
    asThePage: 'ページと同じ',
    transparent: '透明',
    colorsFor: '色',
    lightPage: '白い紙用',
    darkPage: '暗い画面用',
    canEdit: 'あとで開いて編集できるようにする',
    preview: 'プレビュー',
    pictureSize: (width, height) => `${String(width)} × ${String(height)} px`,
    download: 'ダウンロード',
    withGrid: '格子も描く',
    quality: '画質',
  },
  zh: {
    exportWith: '导出（PNG、SVG、HTML 等）…',
    downloadAs: '下载为文件',
    htmlHolds: '供查看用的小文件，可用任何浏览器打开，包含所有页面，支持缩放、查找文字和链接。',
    siteHolds:
      '本页的界面会打包成 ZIP。打开 index.html，点按即可切换界面。代码清晰易读，可以在此基础上继续开发。',
    reactHolds: '用于 React 应用的代码：把文件放进去，作为组件使用，无需安装其他东西。',
    copyCode: '复制代码',
    codeCopied: '已复制',
    pictureSettings: '更多设置',
    readerPage: '跟随查看者的屏幕',
    fileKind: '文件',
    pictureOf: '内容',
    wholePage: '整个页面',
    onlyChosen: '仅所选内容',
    pictureScale: '大小',
    margin: '边距',
    behind: '背景',
    asThePage: '与页面相同',
    transparent: '透明',
    colorsFor: '颜色',
    lightPage: '用于白纸',
    darkPage: '用于深色页面',
    canEdit: '以后可以再次打开和编辑',
    preview: '预览',
    pictureSize: (width, height) => `${String(width)} × ${String(height)} px`,
    download: '下载',
    withGrid: '同时绘制网格',
    quality: '质量',
  },
};
