/** docs/ の Markdown を、GitHub で読める形のままサイトに載せるための読み替え。 */
import { posix } from 'node:path';

import { SITE } from './meta';

/** 見出しの id。docs/ の `#…` は GitHub で開けるように書くので、サイトも GitHub と同じ作り方にする */
export const slugify = (heading: string): string =>
  heading
    .trim()
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-');

/** アプリや見本は絶対 URL で書いてある。同じサイトの中の行き先にする（base は VitePress が付ける） */
export const siteHref = (href: string): string | undefined =>
  href.startsWith(SITE) ? `/${href.slice(SITE.length)}` : undefined;

/** `app.md` は `/install` で開く（config の `rewrites`）。VitePress はリンクのほうを読み替えない */
export const pageHref = (href: string): string =>
  href.replace(/^(\.\/)?app\.md(?=#|$)/u, 'install.md');

/** 行の折り返しの前後が、漢字・かな（約物を含む）どうしか、どちらかが全角の約物 */
const BETWEEN_CJK =
  /[\p{sc=Han}\p{sc=Hira}\p{sc=Kana}\u3000-\u303F\u30FC\uFF00-\uFFEF“”]\n[\p{sc=Han}\p{sc=Hira}\p{sc=Kana}\u3000-\u303F\u30FC\uFF00-\uFFEF“”]|[、。，；：（）「」]\n|\n[、。，；：（）「」]/u;

/** 訳の本文（markdown-it の inline の中身）から、日本語・中国語の字のあいだの折り返しを消す。残すと画面で空白になる。 */
export function joinCjkLines(tokens: { type: string; content: string }[]): void {
  const inline = tokens.filter(({ type, content }) => content !== '' || type === 'softbreak');
  inline.forEach((token, i) => {
    const before = inline[i - 1]?.content.slice(-1) ?? '';
    const after = inline[i + 1]?.content.slice(0, 1) ?? '';
    if (token.type === 'softbreak' && BETWEEN_CJK.test(`${before}\n${after}`)) token.type = 'text';
  });
}

/** `?` のあと（カタログで開くストーリーなど）は見ない */
const LINK = /<a [^>]*?href="([^"#?]*)(?:\?[^"#]*)?(?:#([^"]+))?"/gu;

/** ガイドのページ（パス → HTML）にある、行き先の無いリンク。`places` は、ガイドのほかに指してよいフォルダ。`files` は、そのまま受け取るファイル */
export function deadLinks(
  pages: ReadonlyMap<string, string>,
  { base, places, files }: { base: string; places: readonly string[]; files: readonly string[] },
): string[] {
  const dead = Array.from(pages, ([page, html]) =>
    [...html.matchAll(LINK)].flatMap(([, path = '', hash]) => {
      if (/^[a-z]+:/iu.test(path)) return [];
      const from = path === '' ? page : posix.join(posix.dirname(page), path);
      const site = path.startsWith(base) ? path.slice(base.length) : from;
      if (files.includes(site)) return [];
      const target = site.replace(/(?:(^|\/)|\.html)$/u, (_, dir?: string) =>
        dir === undefined ? '' : `${dir}index`,
      );
      if (places.some((place) => target === `${place}/index`)) return [];
      const found = pages.get(`${target}.html`);
      const isThere =
        found !== undefined &&
        (hash === undefined || found.includes(`id="${decodeURIComponent(hash)}"`));
      return isThere
        ? []
        : [`${page} の ${path}${hash === undefined ? '' : `#${hash}`} の行き先が無い`];
    }),
  );
  return [...new Set(dead.flat())];
}
