/** The picture of a page whose lines flow, as a GIF file. */
import type { Diagram } from '../model';
import { gifWriter } from './gif';
import { onPaper, type PngOptions } from './png';
import { drawnOn } from './raster';

/** What `flow.ts` says of each line that moves. */
const MOVING =
  /data-flow="" style="--flow: (?<flow>-?[\d.]+)px; --time: (?<time>\d+)ms; --wait: (?<wait>-?\d+)ms; --way: (?<way>normal|reverse)"/gu;
/** In milliseconds. The slower ones go a little quicker, so that the file does not get too large. */
const LONGEST = 4000;
const STEP = 50;
const MOST_PIXELS = 4_000_000;

type Told = { flow: number; time: number; wait: number; isBack: boolean };
const toldIn = ({ groups = {} }: { groups?: Record<string, string> | undefined }): Told => ({
  flow: Number(groups['flow']),
  time: Number(groups['time']),
  wait: Number(groups['wait']),
  isBack: groups['way'] === 'reverse',
});

/** After how long all lines of an SVG file are about where they began. 0 where nothing moves. */
export function loopOf(svg: string): number {
  const times = Array.from(svg.matchAll(MOVING), (match) => toldIn(match).time);
  return Math.min(LONGEST, Math.max(0, ...times));
}

/** The SVG file with every line where it is at that part of the loop, from 0 to 1. The same at both ends. */
export function stillAt(svg: string, part: number): string {
  const loop = loopOf(svg);
  return svg.replaceAll(MOVING, (found) => {
    const [match] = found.matchAll(MOVING);
    if (match === undefined) return found;
    const { flow, time, wait, isBack } = toldIn(match);
    const rounds = Math.max(1, Math.round(loop / time));
    const way = (rounds * part - wait / time) % 1;
    return `style="stroke-dashoffset: ${String(Math.round(flow * (isBack ? way : 1 - way) * 1000) / 1000)}px"`;
  });
}

/** The dots of a canvas, with red in the lowest byte. */
function dotsOf(context: CanvasRenderingContext2D): Uint32Array {
  const { canvas } = context;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return new Uint32Array(data.buffer);
}

export type GifPictureOptions = Omit<PngOptions, 'embed' | 'painter'>;
/** The drawing as a GIF file, in which the lines flow as in the editor. It takes a browser. A page that nothing moves on is one picture. */
export async function drawGif(diagram: Diagram, options: GifPictureOptions = {}): Promise<Blob> {
  const { scale = 1, background, ...rest } = options;
  // Where it could be seen through, what moved away would still be there
  const isBare = background === 'none' || background === 'transparent';
  const svg = onPaper(diagram, { ...rest, background: isBare ? undefined : background });
  const loop = loopOf(svg);
  const count = loop === 0 ? 1 : Math.max(2, Math.round(loop / STEP));
  const at = (i: number): string => stillAt(svg, i / count);
  let context = await drawnOn(at(0), scale);
  const pixels = context.canvas.width * context.canvas.height;
  // A GIF is large, and holds no more than 65,535 dots in a row
  if (pixels > MOST_PIXELS)
    context = await drawnOn(at(0), scale * Math.sqrt(MOST_PIXELS / pixels) * 0.99);
  const { width, height } = context.canvas;
  const first = dotsOf(context);
  const writer = gifWriter({
    width,
    height,
    delay: Math.max(2, Math.round(loop / count / 10)),
    samples: [first],
  });
  writer.add(first);
  // oxlint-disable-next-line no-restricted-syntax -- each is drawn on the same canvas, one after the other
  for (let i = 1; i < count; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- see above
    await drawnOn(at(i), scale, context);
    writer.add(dotsOf(context));
  }
  return writer.finish();
}
