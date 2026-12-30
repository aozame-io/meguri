/** ガイドのサイト（site/）の、リンクの読み替えと確かめ方。サイト全体が作れるかは `mise run site:build` が見る。 */
import { expect, test } from 'bun:test';

import { deadLinks, pageHref, siteHref, slugify } from '../site/links';
import { SITE } from '../site/meta';

const base = '/meguri/';
const link = (href: string): string => `<a class="link" href="${href}">x</a>`;
const dead = (html: string): string[] =>
  deadLinks(
    new Map([
      ['index.html', ''],
      ['editor.html', '<h2 id="開くと保存"></h2>'],
      ['ja/start.html', html],
    ]),
    { base, places: ['app'], files: ['licenses.txt'] },
  );

test('ある行き先は通す', () => {
  const there = [
    '/meguri/',
    '/meguri/editor',
    '../editor#開くと保存',
    '/meguri/app/',
    '/meguri/licenses.txt',
    '/meguri/app/?path=/story/a--b',
    'https://a.example/b',
  ];
  expect(dead(there.map(link).join(''))).toEqual([]);
});

test('無いページ、無い見出し、無いフォルダを見つける', () => {
  const missing = [
    '/meguri/gone',
    '/meguri/gone.txt',
    '/meguri/editor#gone',
    '#gone',
    '/meguri/demo/gone/',
    '/meguri/gone/?a',
  ];
  expect(dead(missing.map(link).join(''))).toHaveLength(missing.length);
});

test('公開先の絶対 URL は、サイトの中の行き先にする', () => {
  expect(siteHref(`${SITE}app/`)).toBe('/app/');
  expect(siteHref('https://github.com/aozame-io/soroe')).toBeUndefined();
});

test('app.md へのリンクは、サイトでの場所を指す', () => {
  expect(pageHref('app.md#ファイルを開く')).toBe('install.md#ファイルを開く');
  expect(pageHref('./app.md')).toBe('install.md');
  expect(pageHref('basics.md')).toBe('basics.md');
});

test('見出しの id は GitHub と同じ', () => {
  expect(slugify('Size, words and theme')).toBe('size-words-and-theme');
  expect(slugify('開くと保存')).toBe('開くと保存');
});
