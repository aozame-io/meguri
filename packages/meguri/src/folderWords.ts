/** The words for the folders of pages, in each language. */
export type FolderWords = {
  /** What a new one is called at first. */
  folderName: (number: number) => string;
  newFolder: string;
  toFolder: (name: string) => string;
  outOfFolder: (name: string) => string;
  renameFolder: string;
  /** Its pages stay, in no folder. */
  dissolveFolder: string;
  openFolder: (name: string) => string;
  closeFolder: (name: string) => string;
  sortPages: string;
};

export const FOLDER_WORDS: Readonly<Record<'en' | 'ja' | 'zh', FolderWords>> = {
  en: {
    folderName: (number) => `Group ${String(number)}`,
    newFolder: 'Put in a new page group',
    toFolder: (name) => `Move to “${name}”`,
    outOfFolder: (name) => `Take out of “${name}”`,
    renameFolder: 'Name of the page group',
    dissolveFolder: 'Break up the page group',
    openFolder: (name) => `Show the pages of “${name}”`,
    closeFolder: (name) => `Fold the pages of “${name}”`,
    sortPages: 'Sort the pages by name',
  },
  ja: {
    folderName: (number) => `まとまり ${String(number)}`,
    newFolder: '新しいまとまりに入れる',
    toFolder: (name) => `「${name}」に入れる`,
    outOfFolder: (name) => `「${name}」から出す`,
    renameFolder: 'まとまりの名前',
    dissolveFolder: 'まとまりを解く',
    openFolder: (name) => `「${name}」のページを出す`,
    closeFolder: (name) => `「${name}」のページをたたむ`,
    sortPages: 'ページを名前の順に並べる',
  },
  zh: {
    folderName: (number) => `分组 ${String(number)}`,
    newFolder: '放入新的页面分组',
    toFolder: (name) => `移到“${name}”`,
    outOfFolder: (name) => `从“${name}”中移出`,
    renameFolder: '页面分组的名称',
    dissolveFolder: '解散页面分组',
    openFolder: (name) => `显示“${name}”的页面`,
    closeFolder: (name) => `折叠“${name}”的页面`,
    sortPages: '按名称排列页面',
  },
};
