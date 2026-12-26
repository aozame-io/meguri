/** A page as a PNG file, drawn from the SVG file: by the browser, or by what the app brings where there is none. */
import { PNG_NAME } from '../file/open';
import { withPngText } from '../file/pngText';
import { writeDrawio } from '../file/write';
import type { Diagram } from '../model';
import { DARK_PAPER } from './dark';
import { drawnOn, fileOf } from './raster';
import { drawSvg, type SvgOptions } from './svg';

/** Makes a PNG file of an SVG file, with that many pixels for each one of it. */
export type Painter = (svg: string, scale: number) => Promise<Uint8Array<ArrayBuffer>>;

export type PngOptions = Omit<SvgOptions, 'theme'> & {
  /** `dark` for a picture on a dark page, as with `drawSvg`. Left out, `light`. */
  readonly theme?: 'light' | 'dark' | undefined;
  /** How many pixels stand for one of the drawing. A picture that is too large for the browser gets fewer. */
  readonly scale?: number | undefined;
  /** What draws it where there is no browser: `await resvg()` from `meguri/resvg`. Left out, the browser does. */
  readonly painter?: Painter | undefined;
};

/** The browser draws it. */
async function browserPicture(svg: string, scale: number): Promise<Uint8Array<ArrayBuffer>> {
  const { canvas } = await drawnOn(svg, scale);
  const picture = await fileOf(canvas, 'image/png');
  return new Uint8Array(await picture.arrayBuffer());
}

/** The SVG file with something behind it: what `background` says, or the page, or its paper. */
export function onPaper(diagram: Diagram, options: SvgOptions): string {
  const shown = diagram.pages[options.page ?? 0];
  const paper = options.theme === 'dark' ? DARK_PAPER : '#ffffff';
  return drawSvg(diagram, {
    ...options,
    // Left out, it is the color of the page
    background: options.background ?? (shown?.background === undefined ? paper : undefined),
  });
}

/** The drawing as a PNG file. Without a browser it takes a `painter`. It is white behind, or dark in the dark `theme`, unless `background` says another color. */
export async function drawPng(diagram: Diagram, options: PngOptions = {}): Promise<Blob> {
  const { embed = false, scale = 2, painter = browserPicture, ...rest } = options;
  const svg = onPaper(diagram, rest);
  const bytes = await painter(svg, scale);
  const named = embed
    ? withPngText(bytes, PNG_NAME, encodeURIComponent(writeDrawio(diagram)))
    : bytes;
  return new Blob([named], { type: 'image/png' });
}
