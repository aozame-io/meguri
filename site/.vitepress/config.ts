/** ガイドのサイト（`mise run site:dev`）。ページは docs/ の Markdown をそのまま使う。 */
import { resolve } from 'node:path';

import { defineConfig, type DefaultTheme, type HeadConfig } from 'vitepress';

import { firstLanguageScript } from '../firstLanguage';
import { joinCjkLines, siteHref, slugify } from '../links';
import { ENGLISH, languageOf, LOCALES } from '../locales';
import { APP_DIR, BASE, DEMO_DIR, LICENSES, REPO, SITE } from '../meta';

const icon =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='4' fill='%235b5bd6'/%3E%3Cpath d='M8 3 13 8 8 13 3 8Z' fill='white'/%3E%3C/svg%3E";

/** SNS などに貼られたときの、サイトの名前と絵 */
const SHARED: HeadConfig[] = [
  ['meta', { property: 'og:site_name', content: 'meguri' }],
  ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  [
    'meta',
    {
      property: 'og:image',
      content: `${REPO.replace('github.com', 'raw.githubusercontent.com')}/main/site/images/editor-light.png`,
    },
  ],
];

type Labels = Pick<typeof ENGLISH, 'nav' | 'pages' | 'groups'>;

/** 下の行。文の後ろに、束ねたもののライセンスを開くリンクを足す */
const footer = (message: string, licenses: string): DefaultTheme.Footer => ({
  message: `${message} <a href="${BASE}${LICENSES}" target="_self">${licenses}</a>`,
});

const nav = ({ nav: text, pages }: Labels, base = '/'): DefaultTheme.NavItem[] => [
  { text: text.guide, link: `${base}start`, activeMatch: `^${base}(?!examples|$)` },
  { text: pages.examples, link: `${base}examples` },
  { text: text.catalog, link: `/${DEMO_DIR}/catalog/`, target: '_self' },
  { text: text.app, link: `/${APP_DIR}/`, target: '_self' },
];

const sidebar = ({ pages, groups }: Labels, base = '/'): DefaultTheme.SidebarItem[] => [
  {
    text: groups.look,
    items: [
      { text: pages.examples, link: `${base}examples` },
      { text: pages.install, link: `${base}install` },
      { text: pages.ai, link: `${base}ai` },
    ],
  },
  {
    text: groups.use,
    items: [
      { text: pages.start, link: `${base}start` },
      { text: pages.editor, link: `${base}editor` },
      { text: pages.workflow, link: `${base}workflow` },
      { text: pages.forms, link: `${base}forms` },
    ],
  },
];

/**
 * 検索の索引と検索語を単語に分ける。VitePress の既定は空白と記号で切るだけなので、日本語・中国語は
 * 1 文がまるごと 1 語になって途中の語で当たらない。漢字・かなの続きは 2 文字ずつに分ける。
 * 文字列にしてブラウザにも渡されるので、外の変数を使わない。
 */
function tokenize(text: string): string[] {
  return text.split(/[\n\r\p{Z}\p{P}]+/u).flatMap((word) =>
    word.split(/([\p{sc=Han}\p{sc=Hira}\p{sc=Kana}ー々]+)/u).flatMap((part, index) => {
      if (index % 2 === 0) return part === '' ? [] : [part];
      const pairs = Array.from(part.matchAll(/(?=(..))/gu), ([, pair]) => pair ?? '');
      return pairs.length === 0 ? [part] : pairs;
    }),
  );
}

/** markdown-it に VitePress が渡す env から、docs/ からのパスを取る（env の型は any） */
const pagePath = (env: unknown): string =>
  typeof env === 'object' && env !== null && 'relativePath' in env ? String(env.relativePath) : '';

export default defineConfig({
  title: 'meguri',
  description: ENGLISH.description,
  lang: ENGLISH.lang,
  locales: {
    root: { label: ENGLISH.label },
    ...Object.fromEntries(
      Object.entries(LOCALES).map(([code, locale]) => {
        const { label, lang, description, theme, license } = locale;
        const base = `/${code}/`;
        const themeConfig = {
          ...theme,
          footer: footer(...license),
          nav: nav(locale, base),
          sidebar: sidebar(locale, base),
        };
        return [code, { label, lang, description, themeConfig }];
      }),
    ),
  },
  base: BASE,
  srcDir: resolve(import.meta.dirname, '../../docs'),
  // app/ にはアプリ本体を置く。`app.html` と並ぶと、どちらが開くか分かりにくい
  rewrites: { 'app.md': 'install.md', ':code/app.md': ':code/install.md' },
  cleanUrls: true,
  lastUpdated: true,
  // 行き先は scripts/site.ts が、見出しまで含めて確かめる
  ignoreDeadLinks: true,
  sitemap: { hostname: SITE },
  head: [
    ['link', { rel: 'icon', href: icon }],
    ['meta', { property: 'og:type', content: 'website' }],
  ],
  transformHead({ pageData }) {
    const path = pageData.relativePath.replace(/(?:(^|\/)index)?\.md$/u, '$1');
    // 英語のページだけ。404 には、飛ばす先の訳が無い
    const isEnglish =
      pageData.relativePath !== '404.md' && languageOf(pageData.relativePath) === undefined;
    const first: HeadConfig = ['script', {}, firstLanguageScript(BASE, Object.keys(LOCALES))];
    return [
      ...(isEnglish ? [first] : []),
      ...SHARED,
      ['link', { rel: 'canonical', href: SITE + path }],
      ['meta', { property: 'og:title', content: pageData.title }],
      ['meta', { property: 'og:url', content: SITE + path }],
    ];
  },
  markdown: {
    anchor: { slugify },
    config(md) {
      // VitePress がリンクを読み替える前に直す
      md.core.ruler.push('meguri-docs', (state) => {
        if (languageOf(pagePath(state.env)) !== undefined)
          state.tokens.forEach(({ children }) => {
            joinCjkLines(children ?? []);
          });
        state.tokens
          .flatMap((block) => block.children ?? [])
          .forEach((token) => {
            // `style={{ … }}` のようなコードを Vue の式として読ませない
            if (token.type === 'code_inline') token.attrSet('v-pre', '');
            const href = token.type === 'link_open' ? token.attrGet('href') : null;
            const to = typeof href === 'string' ? siteHref(href) : undefined;
            if (to === undefined) return;
            token.attrSet('href', to);
            // ガイドのページではないので、サイト内の画面遷移に乗せない
            token.attrSet('target', '_self');
          });
      });
    },
  },
  themeConfig: {
    nav: nav(ENGLISH),
    sidebar: sidebar(ENGLISH),
    outline: [2, 3],
    search: {
      provider: 'local',
      options: {
        miniSearch: { options: { tokenize } },
        locales: Object.fromEntries(
          Object.entries(LOCALES).map(([code, { search }]) => [code, { translations: search }]),
        ),
      },
    },
    socialLinks: [{ icon: 'github', link: REPO }],
    footer: footer(...ENGLISH.license),
  },
});
