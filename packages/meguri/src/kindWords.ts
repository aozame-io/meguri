/** What the editor says about the form of a shape, the look of new ones, and a picture of what is chosen. */
export type KindWords = {
  /** The shapes in the list that are on this page. */
  usedHere: string;
  /** The kinds of shapes that few need. */
  otherKinds: string;
  /** The part of the format panel, and its button. */
  form: string;
  changeForm: string;
  /** The field over the forms, which has another name than the one over the list of shapes. */
  findForm: string;
  setStandard: string;
  clearStandard: string;
  /** The switch between soft colors and black and white. */
  softColors: string;
  copyPicture: string;
  /** The browser did not take the picture. */
  noPictureCopy: string;
};

export const KIND_WORDS: Readonly<Record<'en' | 'ja' | 'zh', KindWords>> = {
  en: {
    usedHere: 'On this page',
    otherKinds: 'More kinds',
    form: 'Shape',
    changeForm: 'Change the shape',
    findForm: 'Find another shape',
    setStandard: 'Use this look for new ones',
    clearStandard: 'Reset the look of new ones',
    softColors: 'Soft colors for shapes and lines',
    copyPicture: 'Copy as a picture',
    noPictureCopy:
      'The browser does not let a picture be copied. Download it from the File menu instead.',
  },
  ja: {
    usedHere: 'このページの図形',
    otherKinds: 'ほかの種類',
    form: '形',
    changeForm: '形を変える',
    findForm: '変える形を探す',
    setStandard: 'この見た目を標準にする',
    clearStandard: '標準の見た目を元に戻す',
    softColors: '図形と線に薄い色を付ける',
    copyPicture: '画像としてコピー',
    noPictureCopy:
      '画像のコピーを、ブラウザーが許可していません。代わりに「ファイル」からダウンロードしてください。',
  },
  zh: {
    usedHere: '此页面的图形',
    otherKinds: '更多种类',
    form: '形状',
    changeForm: '更改形状',
    findForm: '查找其他形状',
    setStandard: '将此样式设为默认',
    clearStandard: '恢复原来的默认样式',
    softColors: '为图形和线使用浅色',
    copyPicture: '复制为图片',
    noPictureCopy: '浏览器不允许复制图片。请改为从“文件”菜单下载。',
  },
};
