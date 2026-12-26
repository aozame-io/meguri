/** The words of the window that makes a picture of the page. */
export type PictureLookWords = {
  /** The item of the menu, and the name of the window. */
  pictureWith: string;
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
    pictureWith: 'Picture with settings…',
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
    pictureWith: '設定して画像にする…',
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
    pictureWith: '按设置生成图片…',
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
