import type { FilmWay, Fit, Sides, ToneWay } from '@meguri-dev/core/internal';

import { HTML_WORDS, type HtmlWords } from './htmlWords';

/** What the editor says about how a picture lies in its shape, in each language. */
export type PictureWords = HtmlWords & {
  /** Other words that find the button for pictures in the list of shapes. */
  pictureFinds: string;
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
  /** How light and how colorful it is shown. */
  tone: string;
  toneWays: Readonly<Record<ToneWay, string>>;
  /** Shows its colors as they are in the file. */
  untone: string;
  inFilm: string;
  filmWays: Readonly<Record<FilmWay, string>>;
  /** Leaves only the picture of a video. */
  stillFilm: string;
  /** A video is larger than a drawing can take. */
  filmTooLarge: string;
};

export const PICTURE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', PictureWords>> = {
  en: {
    ...HTML_WORDS.en,
    pictureFinds: 'image photo movie film icon logo',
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
    tone: 'Light and color',
    toneWays: { light: 'Brightness', contrast: 'Contrast', color: 'Saturation', warm: 'Warmth' },
    untone: 'Back to its own colors',
    inFilm: 'Video',
    filmWays: {
      waits: 'Starts when it is pressed',
      once: 'Stops at its end',
      sounds: 'With sound',
    },
    stillFilm: 'Keep only the picture',
    filmTooLarge: 'The video is too large. It can have up to 20 MB.',
  },
  ja: {
    ...HTML_WORDS.ja,
    pictureFinds: '写真 イメージ ビデオ ムービー ロゴ アイコン',
    inShape: '画像',
    pictureFit: '収め方',
    fits: { whole: '全体を入れる', cover: '枠いっぱい', stretch: '引き伸ばす' },
    cropPicture: '切り抜く',
    cutOff: { top: '上を切る', right: '右を切る', bottom: '下を切る', left: '左を切る' },
    endCropping: '切り抜きを終える',
    uncropPicture: '元に戻す',
    tone: '明るさと色',
    toneWays: { light: '明るさ', contrast: 'コントラスト', color: '鮮やかさ', warm: '暖かさ' },
    untone: '元の色に戻す',
    inFilm: '動画',
    filmWays: {
      waits: '押すと始まる',
      once: '最後で止める',
      sounds: '音を出す',
    },
    stillFilm: '画像だけにする',
    filmTooLarge: '動画が大きすぎます。20 MB まで入れられます。',
  },
  zh: {
    ...HTML_WORDS.zh,
    pictureFinds: '图像 照片 影片 徽标 图标',
    inShape: '图片',
    pictureFit: '适应方式',
    fits: { whole: '显示全部', cover: '填满边框', stretch: '拉伸' },
    cropPicture: '裁剪',
    cutOff: { top: '裁去上边', right: '裁去右边', bottom: '裁去下边', left: '裁去左边' },
    endCropping: '完成裁剪',
    uncropPicture: '恢复原图',
    tone: '亮度与颜色',
    toneWays: { light: '亮度', contrast: '对比度', color: '饱和度', warm: '色温' },
    untone: '恢复原来的颜色',
    inFilm: '视频',
    filmWays: {
      waits: '点按后开始',
      once: '播完后停止',
      sounds: '播放声音',
    },
    stillFilm: '只保留图片',
    filmTooLarge: '视频太大，最多 20 MB。',
  },
};
