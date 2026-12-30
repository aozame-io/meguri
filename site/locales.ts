/**
 * サイトの言語。英語（docs/ の直下）が原文で、ほかの言語は docs/<キー>/ に同じ形で置く。
 * 設定（Bun）と画面（ブラウザ）の両方が読むので、ここには値だけを書く。
 */
import type { DefaultTheme } from 'vitepress';

type Locale = {
  /** 言語メニューに出す名前 */
  label: string;
  /** `<html lang>` */
  lang: string;
  description: string;
  /** 目次とヘッダー。ページの題と同じ */
  pages: Record<'start' | 'editor' | 'workflow' | 'forms' | 'install' | 'ai' | 'examples', string>;
  /** 目次の見出し */
  groups: { use: string; look: string };
  nav: { guide: string; catalog: string; app: string };
  /** トップページの画面写真 */
  screenshot: { alt: string; open: string };
  /** トップページの一番上に出す。npm に最初の版を出したら消す */
  notice: { text: string; link: string };
  /** ページの下の文と、束ねたもののライセンスへのリンク */
  license: [message: string, link: string];
};

export const ENGLISH: Locale = {
  label: 'English',
  lang: 'en',
  description: 'An editor for diagrams and screens, for your own web app or as an app of its own.',
  pages: {
    start: 'Getting started',
    editor: 'Diagram editor',
    workflow: 'Workflows in your app',
    forms: 'Forms and approvals in your app',
    install: 'Diagram app',
    ai: 'Drawing with an AI',
    examples: 'Examples to try',
  },
  groups: { use: 'In your app', look: 'Without writing code' },
  nav: { guide: 'Guide', catalog: 'Catalog', app: 'Open the app' },
  screenshot: {
    alt: 'The editor with a flowchart of an order: shapes to choose from on the left, the drawing in the middle, and its format on the right',
    open: 'Try it',
  },
  license: ['Released under the MIT License.', 'Licenses of what is bundled'],
  notice: {
    text: 'meguri is not on npm yet, so it cannot be installed into an app. You can already try it here:',
    link: 'Examples to try',
  },
};

export const LOCALES: Record<
  string,
  Locale & {
    theme: DefaultTheme.Config;
    search: NonNullable<DefaultTheme.LocalSearchOptions['translations']>;
  }
> = {
  ja: {
    label: '日本語',
    lang: 'ja',
    description:
      '図を描いて、画面もデザインできるエディター。自分の Web アプリに組み込むことも、アプリとして使うこともできます。',
    pages: {
      start: 'はじめかた',
      editor: '図のエディター',
      workflow: 'アプリのワークフロー',
      forms: 'フォームと承認をアプリに組み込む',
      install: '図のアプリ',
      ai: 'AI と図を作る',
      examples: '試せる見本',
    },
    groups: { use: 'アプリに組み込む', look: 'コードを書かずに使う' },
    nav: { guide: 'ガイド', catalog: 'カタログ', app: 'アプリを開く' },
    screenshot: {
      alt: '注文の流れを描いたフローチャートを開いたエディター。左に図形の一覧、中央に図、右に書式が並ぶ',
      open: '試してみる',
    },
    license: ['MIT ライセンスで公開しています。', '同梱しているもののライセンス'],
    notice: {
      text: 'meguri はまだ npm にないので、アプリへのインストールはできません。ここで試すことはできます。',
      link: '試せる見本',
    },
    theme: {
      outline: { level: [2, 3], label: 'このページの内容' },
      docFooter: { prev: '前のページ', next: '次のページ' },
      lastUpdated: { text: '最終更新' },
      langMenuLabel: '言語を変える',
      returnToTopLabel: 'ページの先頭へ戻る',
      sidebarMenuLabel: 'メニュー',
      darkModeSwitchLabel: '外観',
      lightModeSwitchTitle: 'ライトモードにする',
      darkModeSwitchTitle: 'ダークモードにする',
      skipToContentLabel: '本文へ移動',
      notFound: {
        title: 'ページが見つかりません',
        quote: 'URL が変わったか、ページが無くなった可能性があります。',
        linkLabel: 'トップページへ',
        linkText: 'トップページへ戻る',
      },
    },
    search: {
      button: { buttonText: '検索', buttonAriaLabel: 'ガイドを検索' },
      modal: {
        displayDetails: '詳細を表示',
        resetButtonTitle: '検索をリセット',
        backButtonTitle: '検索を閉じる',
        noResultsText: '見つかりませんでした:',
        footer: { selectText: '開く', navigateText: '移動', closeText: '閉じる' },
      },
    },
  },
  zh: {
    label: '简体中文',
    lang: 'zh-CN',
    description: '既能画图也能设计界面的编辑器，可以嵌入自己的 Web 应用，也可以作为应用使用。',
    pages: {
      start: '快速开始',
      editor: '绘图编辑器',
      workflow: '应用中的工作流',
      forms: '应用中的表单与审批',
      install: '绘图应用',
      ai: '与 AI 一起画图',
      examples: '在线示例',
    },
    groups: { use: '嵌入应用', look: '无需编写代码' },
    nav: { guide: '指南', catalog: '组件目录', app: '打开应用' },
    screenshot: {
      alt: '编辑器中打开了一张订单流程图：左侧是图形列表，中间是图，右侧是格式',
      open: '试一试',
    },
    license: ['基于 MIT 许可证发布。', '所含软件的许可证'],
    notice: {
      text: 'meguri 还没有发布到 npm，因此还不能安装到应用中。现在可以在这里试用：',
      link: '在线示例',
    },
    theme: {
      outline: { level: [2, 3], label: '本页内容' },
      docFooter: { prev: '上一页', next: '下一页' },
      lastUpdated: { text: '最后更新' },
      langMenuLabel: '切换语言',
      returnToTopLabel: '回到顶部',
      sidebarMenuLabel: '菜单',
      darkModeSwitchLabel: '外观',
      lightModeSwitchTitle: '切换到浅色模式',
      darkModeSwitchTitle: '切换到深色模式',
      skipToContentLabel: '跳到正文',
      notFound: {
        title: '页面未找到',
        quote: '链接可能已更改，或者页面已被移除。',
        linkLabel: '前往首页',
        linkText: '返回首页',
      },
    },
    search: {
      button: { buttonText: '搜索', buttonAriaLabel: '搜索指南' },
      modal: {
        displayDetails: '显示详情',
        resetButtonTitle: '清除搜索',
        backButtonTitle: '关闭搜索',
        noResultsText: '没有找到结果：',
        footer: { selectText: '打开', navigateText: '移动', closeText: '关闭' },
      },
    },
  },
};

/** `ja/editor.md` → `ja`。英語のページなら undefined */
export function languageOf(page: string): string | undefined {
  const code = page.split('/', 1)[0] ?? '';
  return Object.hasOwn(LOCALES, code) ? code : undefined;
}
