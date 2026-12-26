import type { CatalogProblem } from '@meguri-dev/core';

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
  copyCode: string;
};

export const CATALOG_WORDS: Readonly<Record<'en' | 'ja' | 'zh', CatalogWords>> = {
  en: {
    catalogs: 'Catalogs',
    noCatalogs: 'Open a published Soroe catalog to use its real components here.',
    catalogAddress: 'Address of a catalog',
    addCatalog: 'Open this address',
    openCatalog: 'Open the catalog',
    openingCatalog: 'Opening the catalog…',
    catalogProblems: {
      address: 'This is no web address.',
      unreachable:
        'There was no answer. The address may be wrong, or the catalog cannot be read from other sites.',
      noCatalog: 'There is no Soroe catalog at this address.',
    },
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
      `The catalog does not show these texts: ${names}. From its address it takes only Latin letters, digits, spaces, “-” and “_”.`,
    copyCode: 'Copy the code',
  },
  ja: {
    catalogs: 'カタログ',
    noCatalogs: '公開されている Soroe のカタログを開くと、本物のコンポーネントをここで使えます。',
    catalogAddress: 'カタログの URL',
    addCatalog: 'この URL を開く',
    openCatalog: 'カタログを開く',
    openingCatalog: 'カタログを開いています…',
    catalogProblems: {
      address: 'URL の形になっていません。',
      unreachable:
        '応答がありませんでした。URL が違うか、ほかのサイトからは読めないカタログの可能性があります。',
      noCatalog: 'この URL に Soroe のカタログはありません。',
    },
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
      `次の文字はカタログに表示されません: ${names}。URL で渡せるのは、半角の英数字、スペース、「-」、「_」だけです。`,
    copyCode: 'コードをコピー',
  },
  zh: {
    catalogs: '组件目录',
    noCatalogs: '打开已发布的 Soroe 目录，即可在此使用真实的组件。',
    catalogAddress: '目录的网址',
    addCatalog: '打开此网址',
    openCatalog: '打开目录',
    openingCatalog: '正在打开目录…',
    catalogProblems: {
      address: '这不是有效的网址。',
      unreachable: '没有响应。网址可能有误，或者该目录不允许其他网站读取。',
      noCatalog: '此网址没有 Soroe 目录。',
    },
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
      `目录不会显示这些文字：${names}。通过网址只能传递半角英文字母、数字、空格、“-”和“_”。`,
    copyCode: '复制代码',
  },
};
