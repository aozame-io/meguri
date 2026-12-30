/** What the panel says about the pictures that a shape is exported as, in each language. */
export type ExportWords = {
  exports: string;
  addExport: string;
  /** The field for the kind and size of one of them, counted from 1. */
  exportAs: (number: number) => string;
  removeExport: (number: number) => string;
  downloadExports: string;
};

export const EXPORT_WORDS: Readonly<Record<'en' | 'ja' | 'zh', ExportWords>> = {
  en: {
    exports: 'Export',
    addExport: 'Add an export',
    exportAs: (number) => `Picture ${String(number)}`,
    removeExport: (number) => `Remove picture ${String(number)}`,
    downloadExports: 'Download these',
  },
  ja: {
    exports: '書き出し',
    addExport: '書き出す画像を追加',
    exportAs: (number) => `画像 ${String(number)}`,
    removeExport: (number) => `画像 ${String(number)} を外す`,
    downloadExports: 'ダウンロード',
  },
  zh: {
    exports: '导出',
    addExport: '添加导出图片',
    exportAs: (number) => `图片 ${String(number)}`,
    removeExport: (number) => `移除图片 ${String(number)}`,
    downloadExports: '下载',
  },
};
