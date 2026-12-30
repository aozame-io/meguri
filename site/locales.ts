/**
 * サイトの言語。英語（docs/ の直下）が原文で、ほかの言語は docs/<キー>/ に同じ形で置く。
 * 設定（Bun）と画面（ブラウザ）の両方が読むので、ここには値だけを書く。
 */
import type { DefaultTheme } from 'vitepress';

/** 目次の並び。使う人のページが先で、コードを書く人のページは最後にまとめる。値はページの場所 */
export const CONTENTS = [
  { group: 'begin', pages: ['first', 'install', 'examples'] },
  { group: 'draw', pages: ['basics', 'shapes', 'lines', 'looks', 'pen', 'arrange'] },
  { group: 'make', pages: ['text', 'database', 'tables', 'screens', 'design', 'slides'] },
  { group: 'share', pages: ['files', 'export', 'documents', 'review', 'ai'] },
  { group: 'use', pages: ['start', 'editor', 'code', 'props', 'workflow', 'forms'] },
] as const;

type Page = (typeof CONTENTS)[number]['pages'][number];

type Locale = {
  /** 言語メニューに出す名前 */
  label: string;
  /** `<html lang>` */
  lang: string;
  description: string;
  /** 目次とヘッダー。ページの題と同じ */
  pages: Record<Page, string>;
  /** 目次の見出し */
  groups: Record<(typeof CONTENTS)[number]['group'], string>;
  nav: { guide: string; catalog: string; app: string };
  /** トップページの画面写真 */
  screenshot: { alt: string; open: string };
  /** ページの下の文と、束ねたもののライセンスへのリンク */
  license: [message: string, link: string];
};

export const ENGLISH: Locale = {
  label: 'English',
  lang: 'en',
  description:
    'An app to draw flows, systems, databases and screens, and an editor for your own web app.',
  pages: {
    first: 'Your first drawing',
    install: 'The app',
    examples: 'Examples to try',
    basics: 'The basics',
    shapes: 'Shapes, icons and pictures',
    lines: 'Lines',
    looks: 'Colors, letters and motion',
    pen: 'Forms of your own',
    arrange: 'Lining up and grouping',
    text: 'From a text (Mermaid, SQL)',
    database: 'Designing a database',
    tables: 'Tables and charts',
    screens: 'Screens and prototypes',
    design: 'Components and layout',
    slides: 'Slides and presenting',
    files: 'Kinds of files',
    export: 'Pictures, printing and PDF',
    documents: 'Markdown and documents',
    review: 'Comments and changes',
    ai: 'Drawing with an AI',
    start: 'Getting started',
    editor: 'The editor in your app',
    code: 'Drawings in code',
    props: 'Props of the editor',
    workflow: 'Workflows in your app',
    forms: 'Forms and approvals',
  },
  groups: {
    begin: 'Begin',
    draw: 'Draw',
    make: 'What you can make',
    share: 'Files and sharing',
    use: 'For developers',
  },
  nav: { guide: 'Guide', catalog: 'Catalog', app: 'Open the app' },
  screenshot: {
    alt: 'The app with a flowchart that finds a fault: shapes to choose from on the left, the drawing in the middle, and its format on the right',
    open: 'Try it',
  },
  license: ['Released under the MIT License.', 'Licenses of what is bundled'],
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
      '流れ図、システムの構成、データベース、画面を描けるアプリ。エディターは自分の Web アプリにも組み込めます。',
    pages: {
      first: 'はじめての図',
      install: 'アプリの使い方',
      examples: '試せる見本',
      basics: '基本の操作',
      shapes: '図形・アイコン・画像',
      lines: '線',
      looks: '色・文字・動き',
      pen: '自由な形を描く',
      arrange: '並べる・まとめる',
      text: 'テキストから作る（Mermaid、SQL）',
      database: 'データベースの設計',
      tables: '表とグラフ',
      screens: '画面遷移図と試作',
      design: '部品とレイアウト',
      slides: 'スライドと発表',
      files: '開けるファイルと保存の形式',
      export: '画像と印刷と PDF',
      documents: 'Markdown と文書',
      review: 'コメントと変わった所',
      ai: 'AI と図を作る',
      start: 'はじめかた',
      editor: 'エディターを組み込む',
      code: 'コードで図を扱う',
      props: 'エディターの props',
      workflow: 'アプリのワークフロー',
      forms: 'フォームと承認',
    },
    groups: {
      begin: 'はじめる',
      draw: '描く',
      make: '作れるもの',
      share: 'ファイルと共有',
      use: '開発者向け',
    },
    nav: { guide: 'ガイド', catalog: 'カタログ', app: 'アプリを開く' },
    screenshot: {
      alt: '故障の原因を探すフローチャートを開いたアプリ。左に図形の一覧、中央に図、右に書式が並ぶ',
      open: '試してみる',
    },
    license: ['MIT ライセンスで公開しています。', '同梱しているもののライセンス'],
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
    description: '绘制流程、系统架构、数据库和界面的应用，编辑器也可以嵌入自己的 Web 应用。',
    pages: {
      first: '第一张图',
      install: '应用的用法',
      examples: '在线示例',
      basics: '基本操作',
      shapes: '图形、图标与图片',
      lines: '线',
      looks: '颜色、文字与动画',
      pen: '绘制自由形状',
      arrange: '排列与分组',
      text: '从文本生成（Mermaid、SQL）',
      database: '数据库设计',
      tables: '表格与图表',
      screens: '页面流程图与原型',
      design: '组件与布局',
      slides: '幻灯片与演示',
      files: '文件格式',
      export: '图片、打印与 PDF',
      documents: 'Markdown 与文档',
      review: '评论与更改',
      ai: '与 AI 一起画图',
      start: '快速开始',
      editor: '嵌入编辑器',
      code: '用代码处理图',
      props: '编辑器的属性',
      workflow: '应用中的工作流',
      forms: '应用中的表单与审批',
    },
    groups: {
      begin: '开始',
      draw: '绘图',
      make: '可以制作的内容',
      share: '文件与共享',
      use: '面向开发者',
    },
    nav: { guide: '指南', catalog: '组件目录', app: '打开应用' },
    screenshot: {
      alt: '应用中打开了一张查找故障的流程图：左侧是图形列表，中间是图，右侧是格式',
      open: '试一试',
    },
    license: ['基于 MIT 许可证发布。', '所含软件的许可证'],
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
