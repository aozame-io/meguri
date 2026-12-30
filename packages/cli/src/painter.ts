/** Makes a PNG file of an SVG file, with nothing installed. */
import type { Painter } from '@meguri-dev/core';
import { initWasm, Resvg } from '@resvg/resvg-wasm';

import { fontsFor } from './fonts';
import { resvgProgram } from './packed';

/** Wider or higher than this, an AI sees less of it and not more. */
const MOST = 2400;

/** The texts of the SVG file, without its marks. */
const textIn = (svg: string): string =>
  svg
    .replaceAll(/<[^>]*>/gu, ' ')
    .replaceAll(/&#(\d+);/gu, (_, code: string) => String.fromCodePoint(Number(code)));

const start = async (): Promise<void> => initWasm(await resvgProgram());
let ready: Promise<void> | undefined;
/** `onMissing` is told the letters that no font here has. */
export const painterWith =
  (onMissing: (letters: readonly string[]) => void): Painter =>
  async (svg, scale) => {
    ready ??= start();
    await ready;
    const { files, missing } = await fontsFor(textIn(svg));
    if (missing.length > 0) onMissing(missing);
    const [, width = '1', height = '1'] =
      /^<svg [^>]*?width="([\d.]+)" height="([\d.]+)"/u.exec(svg) ?? [];
    const most = MOST / Math.max(Number(width), Number(height));
    const drawing = new Resvg(svg, {
      fitTo: { mode: 'zoom', value: Math.min(scale, most) },
      font: { fontBuffers: [...files] },
    });
    return new Uint8Array(drawing.render().asPng());
  };
