/** A page as a PNG file, drawn from the SVG file: by the browser, or by what the app brings where there is none. */
import { PNG_NAME } from '../file/open';
import { withPngText } from '../file/pngText';
import { writeDrawio } from '../file/write';
import type { Diagram } from '../model';
import { DARK_PAPER } from './dark';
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

/** The largest canvas that this browser draws on, at the scale or below it. A larger one stays empty, without an error. */
function canvasFor(
  page: Document,
  width: number,
  height: number,
  scale: number,
): CanvasRenderingContext2D {
  const canvas = page.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width * scale));
  canvas.height = Math.max(1, Math.ceil(height * scale));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('this browser draws no pictures');
  context.fillRect(0, 0, 1, 1);
  const isDrawn = context.getImageData(0, 0, 1, 1).data[3] === 255;
  context.clearRect(0, 0, 1, 1);
  if (isDrawn || scale < 0.01) return context;
  canvas.width = 0;
  return canvasFor(page, width, height, scale / 1.5);
}

const blobOf = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) reject(new Error('the picture could not be made'));
      else resolve(blob);
    }, 'image/png');
  });

/** The browser draws it. */
async function browserPicture(svg: string, scale: number): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof document === 'undefined')
    throw new Error('drawPng needs a painter where there is no browser: see meguri/resvg');
  const image = document.createElement('img');
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    image.src = url;
    await image.decode();
    const context = canvasFor(document, image.naturalWidth, image.naturalHeight, scale);
    const { canvas } = context;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const picture = await blobOf(canvas);
    return new Uint8Array(await picture.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The drawing as a PNG file. Without a browser it takes a `painter`. It is white behind, or dark in the dark `theme`, unless `background` says another color. */
export async function drawPng(diagram: Diagram, options: PngOptions = {}): Promise<Blob> {
  const { embed = false, scale = 2, painter = browserPicture, ...rest } = options;
  const shown = diagram.pages[options.page ?? 0];
  const paper = options.theme === 'dark' ? DARK_PAPER : '#ffffff';
  const svg = drawSvg(diagram, {
    ...rest,
    // Left out, it is the color of the page
    background: options.background ?? (shown?.background === undefined ? paper : undefined),
  });
  const bytes = await painter(svg, scale);
  const named = embed
    ? withPngText(bytes, PNG_NAME, encodeURIComponent(writeDrawio(diagram)))
    : bytes;
  return new Blob([named], { type: 'image/png' });
}
