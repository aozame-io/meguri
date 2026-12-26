/**
 * Prints the drawing through the browser, whose window for that also saves it as a PDF: with lines and letters that stay
 * sharp, and a text that can be searched.
 */
import {
  type Diagram,
  drawSvg,
  type Formulas,
  type Page,
  type ScreenPictures,
} from '@meguri-dev/core';
import { mark, svgText } from '@meguri-dev/core/internal';

import { laidAs, lay, svgSize, type Laid, type PaperLook } from './sheets';

/** A PDF page cannot be longer than 200 inches. */
const MOST = 200 * 96;
/** The paper has a margin of its own. This is for lines on the edge of the drawing. */
const EDGE = 2;

export type PrintLook = {
  /** The place of the only page to print, from 0. Left out, all of them. */
  page?: number | undefined;
  /** Left out, the paper that a page has itself, and where it has none, a sheet as large as what is on the page. */
  paper?: PaperLook | undefined;
  /** A sheet as large as what is on it also for a page that has paper. */
  own?: boolean | undefined;
};
const px = (value: number): string => `${value.toFixed(3)}px`;

type Printed = { style: string; body: string };

/** What the drawing needs beside itself. */
export type PrintedWith = {
  readonly formulas?: Formulas | undefined;
  readonly screens?: ScreenPictures | undefined;
};
/** On what a page is printed: on its own paper, on another one, or on a sheet as large as the drawing. */
export type PrintedOn = 'its' | 'other' | 'own';
export const printedOn = (diagram: Diagram, page: number, { paper, own }: PrintLook): PrintedOn =>
  paper === undefined
    ? own !== true &&
      diagram.pages[page]?.paper !== undefined &&
      diagram.pages[page].slide === undefined
      ? 'its'
      : 'own'
    : 'other';
/** The page as a picture, as it is on the paper. */
export const pageForPrint = (
  diagram: Diagram,
  page: number,
  on: PrintedOn,
  { formulas, screens }: PrintedWith,
): string =>
  drawSvg(diagram, {
    page,
    background: diagram.pages[page]?.background ?? '#ffffff',
    margin: on === 'other' && diagram.pages[page]?.slide === undefined ? EDGE : undefined,
    sheets: on === 'its',
    formulas,
    screens,
  });

/** How the picture of a page lies on its sheets; nothing when there is one as large as itself. */
export function laidFor(
  svg: string,
  its: Page['paper'],
  on: PrintedOn,
  paper: PaperLook | undefined,
): Laid | undefined {
  if (on === 'its' && its !== undefined) return laidAs(svgSize(svg), its);
  return paper === undefined ? undefined : lay(svgSize(svg), paper);
}

/** A sheet that is as large as the picture. */
function ownSheet(svg: string, name: string): Printed {
  const [width, height] = svgSize(svg);
  const scale = Math.min(1, MOST / Math.max(width, height));
  // Rounded up, or a part of a pixel would go to a sheet of its own
  const [wide, high] = [width, height].map((side) => `${String(Math.ceil(side * scale))}px`);
  return {
    style: `@page ${name}{size:${wide ?? ''} ${high ?? ''};margin:0}.${name}{page:${name};width:${wide ?? ''};height:${high ?? ''}}`,
    body: `<div class="sheet ${name}">${svg}</div>`,
  };
}

/** The picture on sheets of that paper, each with its part of it. */
function onPaper(svg: string, name: string, laid: Laid): Printed {
  const [width, height] = svgSize(svg);
  const { columns, rows, wide, high, scale, left, top } = laid;
  const sheets = Array.from({ length: columns * rows }, (_, i) => {
    const [x, y] = [left - (i % columns) * wide, top - Math.floor(i / columns) * high];
    return `<div class="sheet ${name}"><div class="area"><div class="part" style="left:${px(x)};top:${px(y)}">${svg}</div></div></div>`;
  });
  const [sheetWide, sheetHigh] = [laid.width, laid.height].map((side) => `${String(side)}mm`);
  return {
    style: [
      `@page ${name}{size:${sheetWide ?? ''} ${sheetHigh ?? ''};margin:0}`,
      `.${name}{page:${name};box-sizing:border-box;width:${sheetWide ?? ''};height:${sheetHigh ?? ''};padding:${String(laid.margin)}mm}`,
      `.${name} .area{position:relative;overflow:hidden;width:${px(wide)};height:${px(high)}}`,
      `.${name} .part{position:absolute;width:${px(width * scale)};height:${px(height * scale)}}`,
    ].join(''),
    body: sheets.join(''),
  };
}

/** A document with the sheets for the drawing. */
export function printed(
  diagram: Diagram,
  name: string,
  given: PrintedWith = {},
  look: PrintLook = {},
): string {
  const pages = diagram.pages.flatMap((_, i) => {
    if (look.page !== undefined && look.page !== i) return [];
    const on = printedOn(diagram, i, look);
    const svg = pageForPrint(diagram, i, on, given);
    const laid = laidFor(svg, diagram.pages[i]?.paper, on, look.paper);
    const sheet = `p${String(i)}`;
    return [laid === undefined ? ownSheet(svg, sheet) : onPaper(svg, sheet, laid)];
  });
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    svgText(mark('title', {}, [name])),
    '<style>body{margin:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}',
    '.sheet{overflow:hidden;break-after:page}.sheet:last-child{break-after:auto}',
    'svg{display:block;width:100%;height:100%}',
    ...pages.map(({ style }) => style),
    '</style></head><body>',
    ...pages.map(({ body }) => body),
    '</body></html>',
  ].join('');
}

/** Opens the browser's window for printing. */
export function printDiagram(
  diagram: Diagram,
  name: string,
  given?: PrintedWith,
  look?: PrintLook,
): void {
  const page = document;
  // oxlint-disable-next-line react/iframe-missing-sandbox -- nothing in it is from elsewhere, and a sandbox would keep it from printing
  const frame = page.createElement('iframe');
  // Not `hidden`: Firefox prints nothing then
  frame.style.cssText = 'position:fixed;inset:auto 0 0 auto;width:0;height:0;border:0';
  frame.ariaHidden = 'true';
  frame.srcdoc = printed(diagram, name, given, look);
  frame.addEventListener('load', () => {
    const view = frame.contentWindow;
    view?.addEventListener('afterprint', () => frame.remove());
    view?.print();
  });
  page.body.append(frame);
}
