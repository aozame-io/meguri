/**
 * PNG files where there is no browser, such as in Bun or on a server: drawn by resvg (`@resvg/resvg-js`, MPL-2.0), which
 * the app installs. An entry of its own, `meguri/resvg`: what runs in a browser needs none of it.
 */
import type { Painter } from '../draw/png';

export type { Painter } from '../draw/png';

export type ResvgOptions = {
  /** Paths of fonts that are not installed on the computer. */
  readonly fontFiles?: readonly string[] | undefined;
  /** Whether the fonts of the computer are used too. Left out, they are. */
  readonly systemFonts?: boolean | undefined;
};

/** As many pixels as a browser draws. Each takes four bytes, and a larger picture could take all the memory of a server. */
const MOST = 16_384 ** 2;
const sizeIn = (svg: string): number => {
  const [, width, height] = /^<svg [^>]*?width="([\d.]+)" height="([\d.]+)"/u.exec(svg) ?? [];
  return Number(width) * Number(height);
};

/** What draws the pictures. Give it to `drawPng` as `painter`. */
export async function resvg({
  fontFiles = [],
  systemFonts = true,
}: ResvgOptions = {}): Promise<Painter> {
  const { renderAsync } = await import('@resvg/resvg-js');
  return async (svg, scale) => {
    const picture = await renderAsync(svg, {
      fitTo: { mode: 'zoom', value: Math.min(scale, Math.sqrt(MOST / sizeIn(svg))) },
      font: { fontFiles: [...fontFiles], loadSystemFonts: systemFonts },
    });
    return new Uint8Array(picture.asPng());
  };
}
