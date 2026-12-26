/** What the editor says about scaling with all that is in a thing, and about picking a color and taking pictures apart, in each language. */
export type ScaleWords = {
  /** The menu item that lets the handles take lines and letters along. */
  scaleWith: string;
  scalePart: string;
  scaleHint: string;
  scalePercent: string;
  scale: string;
  endScaling: string;
  /** Takes a color from anywhere on the screen. */
  pickColor: string;
  /** Makes shapes of a picture that is an SVG. */
  unpackPicture: string;
};

export const SCALE_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ScaleWords>> = {
  en: {
    scaleWith: 'Scale with lines and text',
    scalePart: 'Scale with lines and text',
    scaleHint: 'Pull a handle: lines, text and corners grow as well.',
    scalePercent: 'Size',
    scale: 'Scale',
    endScaling: 'Done',
    pickColor: 'Pick from the screen',
    unpackPicture: 'Turn into shapes',
  },
  ja: {
    scaleWith: '線と文字ごと拡大・縮小',
    scalePart: '線と文字ごと拡大・縮小',
    scaleHint: 'ハンドルを引くと、線、文字、角の丸みも同じ割合で変わります。',
    scalePercent: '大きさ',
    scale: '変える',
    endScaling: '終わる',
    pickColor: '画面から色を拾う',
    unpackPicture: '図形に変える',
  },
  zh: {
    scaleWith: '连同线条和文字缩放',
    scalePart: '连同线条和文字缩放',
    scaleHint: '拖动控制点时，线条、文字和圆角会按相同比例变化。',
    scalePercent: '大小',
    scale: '缩放',
    endScaling: '完成',
    pickColor: '从屏幕取色',
    unpackPicture: '转换为图形',
  },
};
