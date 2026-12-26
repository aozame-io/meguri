/** The words for the paper of a page, for what lies behind the drawing, and for the sizes of frames, in each language. */
import { FRAME_WORDS, type FrameWords } from './frameWords';

export type SheetWords = FrameWords & {
  /** The title of that part. */
  sheets: string;
  noSheets: string;
  otherSheet: string;
  sheetWidth: string;
  sheetHeight: string;
  turnSheet: string;
  behindPage: string;
  nothingBehind: string;
  pictureBehind: string;
  choosePicture: string;
  pictureWidth: string;
};

export const SHEET_WORDS: Readonly<Record<'en' | 'ja' | 'zh', SheetWords>> = {
  en: {
    ...FRAME_WORDS.en,
    sheets: 'Paper and background',
    noSheets: 'No sheets',
    otherSheet: 'Another size',
    sheetWidth: 'Width of the sheet',
    sheetHeight: 'Height of the sheet',
    turnSheet: 'Turn the sheet',
    behindPage: 'Behind the drawing',
    nothingBehind: 'Nothing',
    pictureBehind: 'A picture',
    choosePicture: 'Choose a picture…',
    pictureWidth: 'Width of the picture',
  },
  ja: {
    ...FRAME_WORDS.ja,
    sheets: '用紙と背景',
    noSheets: '用紙なし',
    otherSheet: 'ほかの大きさ',
    sheetWidth: '用紙の幅',
    sheetHeight: '用紙の高さ',
    turnSheet: '用紙の向きを変える',
    behindPage: '図の後ろ',
    nothingBehind: 'なし',
    pictureBehind: '画像',
    choosePicture: '画像を選ぶ…',
    pictureWidth: '画像の幅',
  },
  zh: {
    ...FRAME_WORDS.zh,
    sheets: '纸张与背景',
    noSheets: '无纸张',
    otherSheet: '其他大小',
    sheetWidth: '纸张宽度',
    sheetHeight: '纸张高度',
    turnSheet: '旋转纸张',
    behindPage: '图的后面',
    nothingBehind: '无',
    pictureBehind: '图片',
    choosePicture: '选择图片…',
    pictureWidth: '图片宽度',
  },
};
