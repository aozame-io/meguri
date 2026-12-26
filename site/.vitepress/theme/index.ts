/** VitePress の既定のテーマに、エディターと同じ色と書体、トップページの画面写真と、まだ npm に無いことの知らせを足す。 */
import { useData, withBase, type Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme-without-fonts';
import { defineComponent, h, watch } from 'vue';

import { LANGUAGE_KEY } from '../../firstLanguage';
import dark from '../../images/editor-dark.png';
import light from '../../images/editor-light.png';
import { ENGLISH, languageOf, LOCALES } from '../../locales';
import { DEMO_DIR } from '../../meta';

import '@najimu/theme/fonts.css';
import './style.css';

const Layout = defineComponent(() => {
  const { page, localeIndex } = useData();
  // 言語を切り替えたら覚えて、次に来たときもその言語で開く（site/firstLanguage.ts）
  watch(localeIndex, (code) => {
    try {
      localStorage.setItem(LANGUAGE_KEY, code);
    } catch {
      // 保存を禁じているブラウザ
    }
  });
  const code = () => languageOf(page.value.relativePath);
  const labels = () => LOCALES[code() ?? ''] ?? ENGLISH;

  const notice = () => {
    const { text, link } = labels().notice;
    const base = code() === undefined ? '/' : `/${code() ?? ''}/`;
    return h('p', { class: 'site-notice' }, [
      text,
      ' ',
      h('a', { href: withBase(`${base}examples`) }, link),
    ]);
  };

  /** 押すと、写っているエディターの実物が開く */
  const screenshot = () => {
    const { alt, open } = labels().screenshot;
    const size = { alt, width: 1280, height: 800 };
    return h('a', { class: 'site-shot', href: withBase(`/${DEMO_DIR}/editor/`), target: '_self' }, [
      h('img', { class: 'site-shot-light', src: light, ...size }),
      h('img', { class: 'site-shot-dark', src: dark, ...size }),
      h('span', { class: 'site-shot-label' }, open),
    ]);
  };

  return () =>
    h(DefaultTheme.Layout, null, { 'home-hero-before': notice, 'home-hero-after': screenshot });
});

export default { extends: DefaultTheme, Layout } satisfies Theme;
