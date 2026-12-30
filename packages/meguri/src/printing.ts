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
  type Stage,
} from '@meguri-dev/core';
import { framesOn, mark, pagesOnSlides, svgText } from '@meguri-dev/core/internal';

import { laidAs, lay, svgSize, type Laid, type PaperLook } from './sheets';

/** A PDF page cannot be longer than 200 inches. */
const MOST = 200 * 96;
/** The paper has a margin of its own. This is for lines on the edge of the drawing. */
const EDGE = 2;

export type PrintLook = {
  /** The place of the only page to print, from 0. Left out, all of them. */
  page?: number | undefined;
  /** Also the pages of diagrams that a slide shows, which are left out else. */
  sources?: boolean | undefined;
  /** Left out, the paper that a page has itself, and where it has none, a sheet as large as what is on the page. */
  paper?: PaperLook | undefined;
  /** A sheet as large as what is on it also for a page that has paper. */
  own?: boolean | undefined;
  /** Each frame on a sheet of its own size, without what is around it. A page that has none is printed as it is. */
  frames?: boolean | undefined;
};
const px = (value: number): string => `${value.toFixed(3)}px`;

/** The places of the pages that are printed. */
export function pagesToPrint(diagram: Diagram, { page, sources }: PrintLook): number[] {
  if (page !== undefined) return [page];
  const left = sources === true ? undefined : pagesOnSlides(diagram);
  return diagram.pages.flatMap(({ id }, i) => (left?.has(id) === true ? [] : [i]));
}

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

/** A picture for paper, and how it lies on that. */
export type Piece = { svg: string; laid: Laid | undefined };
const frameLook = (page: number, { formulas, screens }: PrintedWith) =>
  ({ page, margin: 0, background: '#ffffff', formulas, screens }) as const;
/** The pictures that a page is printed as: one, or one of each of its frames. */
export function piecesOf(
  diagram: Diagram,
  page: number,
  given: PrintedWith,
  look: PrintLook,
): Piece[] {
  const asked = diagram.pages[page];
  const frames = look.frames === true && asked !== undefined ? framesOn(asked) : [];
  if (frames.length > 0)
    return frames.map(({ id, box }) => {
      const svg = drawSvg(diagram, { ...frameLook(page, given), only: [id], area: box });
      const [width, height] = svgSize(svg);
      return { svg, laid: laidAs([width, height], { width, height }) };
    });
  const on = printedOn(diagram, page, look);
  const svg = pageForPrint(diagram, page, on, given);
  return [{ svg, laid: laidFor(svg, asked?.paper, on, look.paper) }];
}
/** All frames of a page as they stand there, without what is around them. */
export const framesPicture = (diagram: Diagram, page: number, given: PrintedWith): string => {
  const asked = diagram.pages[page];
  const only = asked === undefined ? [] : framesOn(asked).map(({ id }) => id);
  return drawSvg(diagram, { ...frameLook(page, given), only, margin: 40 });
};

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
  const pages = pagesToPrint(diagram, look).flatMap((i) =>
    piecesOf(diagram, i, given, look).map(({ svg, laid }, j) => {
      const sheet = `p${String(i)}${j === 0 ? '' : `-${String(j)}`}`;
      return laid === undefined ? ownSheet(svg, sheet) : onPaper(svg, sheet, laid);
    }),
  );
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

/** Prints what the editor shows, once the pictures of the screens in it are there. */
export async function printStage(
  stage: Stage | undefined,
  name: string,
  look: PrintLook,
): Promise<void> {
  if (stage === undefined) return;
  const formulas = stage.editor.formulas();
  const screens = await stage.screenPictures();
  printDiagram(stage.editor.diagram(), name, { formulas, screens }, look);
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
