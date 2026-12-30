/**
 * All pages as one HTML file, which opens in any browser, without anything else. A small script (`viewer/`) lets the reader move,
 * zoom and search in it. Where scripts are not allowed, the pages stand below each other.
 */
import { svgText } from '../canvas/marks';
import { fontFace } from '../fontFile';
import type { Diagram } from '../model';
import { VIEWER, VIEWER_HASH } from '../viewer/code';
import { VIEWER_STYLE } from '../viewer/look';
import { pageName } from './naming';
import { drawSvg, type SvgOptions } from './svg';
import { fontRules } from './webFonts';

export type HtmlOptions = Pick<
  SvgOptions,
  'margin' | 'grid' | 'theme' | 'embed' | 'measure' | 'formulas' | 'screens' | 'moves'
> & {
  /** What the tab of the browser says. Left out, the name of the first page. */
  readonly title?: string | undefined;
  /** The language of the texts, such as `ja`. */
  readonly lang?: string | undefined;
};
const SCHEMES = { light: 'light', dark: 'dark', auto: 'light dark' } as const;
/** Whatever a drawing says, nothing runs but our script, and the page asks nobody for anything but pictures and fonts. */
const POLICY = [
  "default-src 'none'",
  `script-src '${VIEWER_HASH}'`,
  "style-src 'unsafe-inline'",
  'img-src data: blob: https: http:',
  'media-src data: blob: https:',
  'font-src data: https:',
  "base-uri 'none'",
  "form-action 'none'",
].join(';');

/** The drawing as the text of an HTML file, with links from page to page. It can be opened and edited again, unless `embed` is `false`. */
export function drawHtml(diagram: Diagram, options: HtmlOptions = {}): string {
  const { title, lang, theme = 'auto', embed = true, moves = true, ...rest } = options;
  const { pages } = diagram;
  // Once, and not in the picture of each page
  const faces = [
    ...(diagram.fonts ?? []).map((font) => fontFace(font)),
    fontRules({ things: pages.flatMap(({ things }) => things) }) ?? '',
  ];
  const name = title ?? pages[0]?.name ?? '';
  const isOne = pages.length < 2;
  const sections = pages.map((page, i) => {
    const svg = drawSvg(diagram, {
      ...rest,
      theme,
      moves,
      fonts: false,
      named: true,
      ...(isOne ? {} : { ending: `-${String(i + 1)}` }),
      page: i,
      embed: embed && i === 0,
    });
    const head = isOne ? '' : `<h2>${svgText(page.name)}</h2>`;
    return `<section id="${pageName(i)}"${page.slide === undefined ? '' : ' data-slide'}>${head}<div>${svg}</div></section>`;
  });
  const links = pages.map((page, i) => `<a href="#${pageName(i)}">${svgText(page.name)}</a>`);
  return [
    '<!doctype html>',
    lang === undefined ? '<html>' : `<html lang="${lang.replaceAll(/[^\w-]/gu, '')}">`,
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`,
    '<meta name="viewport" content="width=device-width">',
    `<meta name="color-scheme" content="${SCHEMES[theme]}">`,
    `<title>${svgText(name)}</title>`,
    `<style>:root{color-scheme:${SCHEMES[theme]}}${VIEWER_STYLE}${faces.join('')}</style>`,
    `<header><h1>${svgText(name)}</h1></header>`,
    `<main>${sections.join('\n')}</main>`,
    ...(isOne ? [] : [`<nav>${links.join('')}</nav>`]),
    `<script>${VIEWER}</script>`,
    '</html>\n',
  ].join('\n');
}
