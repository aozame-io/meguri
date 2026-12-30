import type { CatalogProblem } from '@meguri-dev/core';
import { copyName } from '@meguri-dev/core/internal';

import type { CatalogCopyProblem } from './diagramEditorProps';

/** What the editor says about catalogs of components, in each language. */
export type CatalogWords = {
  /** The list of them. */
  catalogs: string;
  noCatalogs: string;
  /** The field for the address of another one, and its button. */
  catalogAddress: string;
  addCatalog: string;
  /** Opens the one that the drawing has parts of. */
  openCatalog: string;
  openingCatalog: string;
  catalogProblems: Readonly<Record<CatalogProblem, string>>;
  /** The buttons that take one from this computer. */
  catalogHere: string;
  catalogFolder: string;
  catalogArchive: string;
  /** Opens a small one on the web, to see what this is. */
  sampleCatalog: string;
  copyStates: Readonly<Record<'taking' | CatalogCopyProblem, string>>;
  /** The drawing has parts of one that came from a computer. */
  copyWanted: (name: string) => string;
  closeCatalog: (name: string) => string;
  /** The drawing has parts of a catalog that is not open. */
  catalogWanted: (address: string) => string;
  findPart: (catalog: string) => string;
  /** What stands in that field, which is narrow. */
  findByName: string;
  noPart: string;
  /** The part of the panel for a chosen one. */
  catalogPart: string;
  story: string;
  /** The catalog has no such story any more. */
  storyGone: string;
  /** Nothing in the catalog says what can be set. */
  noProps: string;
  /** A choice that leaves the prop as it is without one. */
  propUnset: string;
  resetProps: string;
  /** These are set, and the catalog has them no more. */
  propsGone: (names: string) => string;
  /** The catalog drops such texts. */
  textDropped: (names: string) => string;
  catalogOlder: (names: string) => string;
  copyCode: string;
};

export const CATALOG_WORDS: Readonly<Record<'en' | 'ja' | 'zh', CatalogWords>> = {
  en: {
    catalogs: 'Catalogs',
    noCatalogs:
      'Use the real components of your app here, from a catalog that Soroe or Storybook has built.',
    catalogAddress: 'Address of a catalog',
    addCatalog: 'Open this address',
    openCatalog: 'Open the catalog',
    openingCatalog: 'Opening the catalog…',
    catalogProblems: {
      address: 'This is no web address.',
      unreachable:
        'There was no answer. The address may be wrong, or the catalog cannot be read from other sites.',
      noCatalog: 'There is no catalog at this address.',
    },
    catalogHere: 'From this computer',
    catalogFolder: 'Folder',
    catalogArchive: 'ZIP',
    sampleCatalog: 'Try a sample',
    copyStates: {
      taking: 'Reading the files…',
      noCatalog:
        'There is no catalog in it. Choose the folder that the build has written, with “index.json” and “iframe.html” in it.',
      tooLarge: 'This catalog is too large. It can have 50,000 files, and 500 MB.',
      notKept: 'There was no room to keep the catalog. It is here until you close the app.',
    },
    copyWanted: (name) =>
      `This diagram has components of the catalog “${name}” from a computer. They are shown when you take in the same catalog here.`,
    closeCatalog: (name) => `Close the catalog “${name}”`,
    catalogWanted: (address) =>
      `This diagram has components of ${address}. They are shown when you open that catalog, which runs its code in a closed frame.`,
    findPart: (catalog) => `Find a component in “${catalog}”`,
    findByName: 'Find by name',
    noPart: 'No component has this name.',
    catalogPart: 'Component of a catalog',
    story: 'Story',
    storyGone: 'The catalog no longer has this story. Choose another one.',
    noProps: 'The catalog does not say what can be changed here.',
    propUnset: 'Not set',
    resetProps: 'Undo all changes',
    propsGone: (names) => `The component no longer takes these: ${names}`,
    textDropped: (names) =>
      `The catalog does not show these texts: ${names}. It takes letters and digits of any language, spaces, “-”, “_” and marks such as “、。！？”, but no symbols such as “&”, “/”, “:” or “!”, and no emoji.`,
    catalogOlder: (names) =>
      `The catalog does not show these texts: ${names}. It was made with an older Soroe, which takes only Latin letters. From 0.1.0-alpha.10 on it takes those of any language.`,
    copyCode: 'Copy the code',
  },
  ja: {
    catalogs: 'カタログ',
    noCatalogs: 'Soroe や Storybook で作ったカタログのコンポーネントを、本物のまま図に置けます。',
    catalogAddress: 'カタログの URL',
    addCatalog: 'この URL を開く',
    openCatalog: 'カタログを開く',
    openingCatalog: 'カタログを開いています…',
    catalogProblems: {
      address: 'URL の形になっていません。',
      unreachable:
        '応答がありませんでした。URL が違うか、ほかのサイトからは読めないカタログの可能性があります。',
      noCatalog: 'この URL にカタログはありません。',
    },
    catalogHere: 'このパソコンから',
    catalogFolder: 'フォルダー',
    catalogArchive: 'ZIP',
    sampleCatalog: '見本を試す',
    copyStates: {
      taking: 'ファイルを読んでいます…',
      noCatalog:
        'カタログが見つかりませんでした。ビルドで書き出したフォルダー（index.json と iframe.html が入っているもの）を選んでください。',
      tooLarge: 'このカタログは大きすぎます（上限は 5 万ファイル、500 MB）。',
      notKept: '空きが足りず、カタログを残せませんでした。アプリを閉じるまで使えます。',
    },
    copyWanted: (name) =>
      `この図には、手元から取り込んだカタログ「${name}」のコンポーネントがあります。同じカタログを取り込むと表示されます。`,
    closeCatalog: (name) => `カタログ「${name}」を閉じる`,
    catalogWanted: (address) =>
      `この図には ${address} のコンポーネントがあります。カタログを開くと表示されます。カタログのコードは、切り離された枠の中で動きます。`,
    findPart: (catalog) => `「${catalog}」のコンポーネントを探す`,
    findByName: '名前で探す',
    noPart: 'この名前のコンポーネントはありません。',
    catalogPart: 'カタログのコンポーネント',
    story: 'ストーリー',
    storyGone: 'このストーリーは、カタログからなくなりました。ほかのストーリーを選んでください。',
    noProps: '変えられる項目が、カタログに書かれていません。',
    propUnset: '指定なし',
    resetProps: '変更をすべて元に戻す',
    propsGone: (names) => `コンポーネントが受け取らなくなった項目: ${names}`,
    textDropped: (names) =>
      `次の文字はカタログに表示されません: ${names}。使えるのは、文字と数字、スペース、「-」、「_」、「、。！？」のような記号です。半角の「&」「/」「:」「!」などと絵文字は使えません。`,
    catalogOlder: (names) =>
      `次の文字はカタログに表示されません: ${names}。このカタログは古い Soroe で作られていて、半角の英数字しか使えません。0.1.0-alpha.10 以降で作り直すと、日本語も使えます。`,
    copyCode: 'コードをコピー',
  },
  zh: {
    catalogs: '组件目录',
    noCatalogs: '可以把 Soroe 或 Storybook 生成的目录中的真实组件放到图表中。',
    catalogAddress: '目录的网址',
    addCatalog: '打开此网址',
    openCatalog: '打开目录',
    openingCatalog: '正在打开目录…',
    catalogProblems: {
      address: '这不是有效的网址。',
      unreachable: '没有响应。网址可能有误，或者该目录不允许其他网站读取。',
      noCatalog: '此网址没有组件目录。',
    },
    catalogHere: '从这台电脑',
    catalogFolder: '文件夹',
    catalogArchive: 'ZIP',
    sampleCatalog: '试用示例',
    copyStates: {
      taking: '正在读取文件…',
      noCatalog: '没有找到组件目录。请选择构建生成的文件夹（其中有 index.json 和 iframe.html）。',
      tooLarge: '此目录太大（上限为 5 万个文件，500 MB）。',
      notKept: '空间不足，无法保存该目录。在关闭应用之前可以使用。',
    },
    copyWanted: (name) =>
      `此图表包含从电脑导入的目录“${name}”的组件。在这里导入同一个目录后即可显示。`,
    closeCatalog: (name) => `关闭目录“${name}”`,
    catalogWanted: (address) =>
      `此图表包含 ${address} 的组件。打开该目录后即可显示。目录的代码会在隔离的框架中运行。`,
    findPart: (catalog) => `在“${catalog}”中查找组件`,
    findByName: '按名称查找',
    noPart: '没有此名称的组件。',
    catalogPart: '目录中的组件',
    story: '故事',
    storyGone: '目录中已没有这个故事。请选择其他故事。',
    noProps: '目录中没有说明可以更改哪些内容。',
    propUnset: '未设置',
    resetProps: '撤销所有更改',
    propsGone: (names) => `组件不再接受这些属性：${names}`,
    textDropped: (names) =>
      `目录不会显示这些文字：${names}。可以使用各种语言的文字和数字、空格、“-”、“_”以及“、。！？”等标点，不能使用半角的“&”“/”“:”“!”等符号和表情符号。`,
    catalogOlder: (names) =>
      `目录不会显示这些文字：${names}。该目录由旧版 Soroe 生成，只能使用半角英文字母和数字。用 0.1.0-alpha.10 或更新的版本重新生成后，就可以使用中文。`,
    copyCode: '复制代码',
  },
};

/** Why there is nothing to be seen of a part whose catalog is not open. */
export function wantedWords(words: CatalogWords, address: string): string {
  const name = copyName(address);
  return name === undefined ? words.catalogWanted(address) : words.copyWanted(name);
}
