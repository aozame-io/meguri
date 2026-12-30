import type { Tilt } from '@meguri-dev/core/internal';

/** What the panel says about a shape that is turned in space, in each language. */
export type TiltWords = {
  /** The title over the fields. */
  tilt: string;
  tiltFields: Readonly<Record<keyof Tilt, string>>;
};

export const TILT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', TiltWords>> = {
  en: {
    tilt: '3D',
    tiltFields: {
      x: 'Tip back',
      y: 'Turn sideways',
      depth: 'Nearer',
      camera: 'Seen from (0: no perspective)',
    },
  },
  ja: {
    tilt: '立体',
    tiltFields: {
      x: '奥へ倒す',
      y: '横へ向ける',
      depth: '手前に出す',
      camera: '見る距離（0 で遠近なし）',
    },
  },
  zh: {
    tilt: '立体',
    tiltFields: {
      x: '向后倾斜',
      y: '向侧面转',
      depth: '靠近',
      camera: '观看距离（0 为无透视）',
    },
  },
};
