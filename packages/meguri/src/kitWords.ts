/** What the editor says about kits, in each language. */
export type KitWords = {
  /** The list of them. */
  kits: string;
  noKits: string;
  openKit: string;
  /** Takes the styles of a kit into the drawing before any of its components. */
  takeKitStyles: (name: string) => string;
  updateKit: (name: string) => string;
  removeKit: (name: string) => string;
  /** A kit has styles and no components. */
  onlyStyles: string;
  /** Where the component of a copy comes from. */
  fromKit: (name: string) => string;
  /** The file that was opened has nothing to share. */
  bareKit: string;
};

export const KIT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', KitWords>> = {
  en: {
    kits: 'Kits',
    noKits: 'Open another diagram to use its components and styles here.',
    openKit: 'Open a kit',
    takeKitStyles: (name) => `Use the styles of “${name}”`,
    updateKit: (name) => `Update “${name}”`,
    removeKit: (name) => `Remove the kit “${name}”`,
    onlyStyles: 'Only styles',
    fromKit: (name) => `From the kit “${name}”`,
    bareKit: 'This file has no components and no styles to use here.',
  },
  ja: {
    kits: '部品集',
    noKits: 'ほかの図を開くと、その部品とスタイルをここで使えます。',
    openKit: '部品集を開く',
    takeKitStyles: (name) => `「${name}」のスタイルを使う`,
    updateKit: (name) => `「${name}」を更新`,
    removeKit: (name) => `部品集「${name}」を外す`,
    onlyStyles: 'スタイルだけ',
    fromKit: (name) => `部品集「${name}」から`,
    bareKit: 'このファイルには、ここで使える部品もスタイルもありません。',
  },
  zh: {
    kits: '组件集',
    noKits: '打开其他图表，即可在此使用其中的组件和样式。',
    openKit: '打开组件集',
    takeKitStyles: (name) => `使用“${name}”的样式`,
    updateKit: (name) => `更新“${name}”`,
    removeKit: (name) => `移除组件集“${name}”`,
    onlyStyles: '仅样式',
    fromKit: (name) => `来自组件集“${name}”`,
    bareKit: '此文件中没有可在此使用的组件或样式。',
  },
};
