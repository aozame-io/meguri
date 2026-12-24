import type { Fit, Sides } from '@meguri-dev/core/internal';

/** What the editor says about how a picture lies in its shape, in each language. */
export type PictureWords = {
  inShape: string;
  pictureFit: string;
  /** `whole` shows all of the picture. */
  fits: Readonly<Record<Fit | 'whole', string>>;
  /** Cuts a part out with the handles on the drawing. */
  cropPicture: string;
  cutOff: Readonly<Record<keyof Sides, string>>;
  endCropping: string;
  /** Shows all of it again. */
  uncropPicture: string;
};

export const PICTURE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PictureWords>> = {
  en: {
    inShape: 'Picture',
    pictureFit: 'Fit',
    fits: { whole: 'Show all of it', cover: 'Fill the frame', stretch: 'Stretch' },
    cropPicture: 'Crop',
    cutOff: {
      top: 'Cut off top',
      right: 'Cut off right',
      bottom: 'Cut off bottom',
      left: 'Cut off left',
    },
    endCropping: 'Finish cropping',
    uncropPicture: 'Show all again',
  },
  ja: {
    inShape: '画像',
    pictureFit: '収め方',
    fits: { whole: '全体を入れる', cover: '枠いっぱい', stretch: '引き伸ばす' },
    cropPicture: '切り抜く',
    cutOff: { top: '上を切る', right: '右を切る', bottom: '下を切る', left: '左を切る' },
    endCropping: '切り抜きを終える',
    uncropPicture: '元に戻す',
  },
  zh: {
    inShape: '图片',
    pictureFit: '适应方式',
    fits: { whole: '显示全部', cover: '填满边框', stretch: '拉伸' },
    cropPicture: '裁剪',
    cutOff: { top: '裁去上边', right: '裁去右边', bottom: '裁去下边', left: '裁去左边' },
    endCropping: '完成裁剪',
    uncropPicture: '恢复原图',
  },
};
