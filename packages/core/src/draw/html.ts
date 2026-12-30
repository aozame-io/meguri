/** All pages as one HTML file, which opens in any browser, without anything else and without a script. */
import { svgText } from '../canvas/marks';
import { fontFace } from '../fontFile';
import type { Diagram } from '../model';
import { drawSvg, type SvgOptions } from './svg';
import { fontRules } from './webFonts';

export type HtmlOptions = Pick<
  SvgOptions,
  'margin' | 'grid' | 'theme' | 'embed' | 'measure' | 'formulas' | 'screens'
> & {
  /** What the tab of the browser says. Left out, the name of the first page. */
  readonly title?: string | undefined;
  /** The language of the texts, such as `ja`. */
  readonly lang?: string | undefined;
};
const STYLE = [
  'body{margin:0;font:16px/1.5 system-ui,sans-serif;background:Canvas;color:CanvasText}',
  'nav{display:flex;flex-wrap:wrap;gap:.25rem 1rem;padding:.75rem 1rem;border-bottom:1px solid GrayText}',
  'section{padding:1rem}h2{font-size:1.125rem;margin:0 0 .5rem}',
  // As large as it is drawn, however narrow the window
  'section>div{overflow:auto}svg{display:block;flex:none}',
].join('');
const SCHEMES = { light: 'light', dark: 'dark', auto: 'light dark' } as const;
const idOf = (page: number): string => `page-${String(page + 1)}`;

/** The drawing as the text of an HTML file, with links from page to page. It can be opened and edited again, unless `embed` is `false`. */
export function drawHtml(diagram: Diagram, options: HtmlOptions = {}): string {
  const { title, lang, theme = 'auto', embed = true, ...rest } = options;
  const { pages } = diagram;
  // Once, and not in the picture of each page
  const faces = [
    ...(diagram.fonts ?? []).map((font) => fontFace(font)),
    fontRules({ things: pages.flatMap(({ things }) => things) }) ?? '',
  ];
  const isOne = pages.length < 2;
  const sections = pages.map((page, i) => {
    const svg = drawSvg(diagram, {
      ...rest,
      theme,
      fonts: false,
      page: i,
      embed: embed && i === 0,
    });
    const head = isOne ? '' : `<h2>${svgText(page.name)}</h2>`;
    return `<section id="${idOf(i)}">${head}<div>${svg}</div></section>`;
  });
  const links = pages.map((page, i) => `<a href="#${idOf(i)}">${svgText(page.name)}</a>`);
  return [
    '<!doctype html>',
    lang === undefined ? '<html>' : `<html lang="${lang.replaceAll(/[^\w-]/gu, '')}">`,
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width">',
    `<meta name="color-scheme" content="${SCHEMES[theme]}">`,
    `<title>${svgText(title ?? pages[0]?.name ?? '')}</title>`,
    `<style>:root{color-scheme:${SCHEMES[theme]}}${STYLE}${faces.join('')}</style>`,
    ...(isOne ? [] : [`<nav>${links.join('')}</nav>`]),
    `<main>${sections.join('\n')}</main>`,
    '</html>\n',
  ].join('\n');
}
