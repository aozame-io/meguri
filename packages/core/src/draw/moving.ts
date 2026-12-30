/** The picture of a page whose lines flow and whose shapes move, as a GIF file. */
import { boxAround, cornersOf, type Box, type Point } from '../canvas/geometry';
import type { Diagram } from '../model';
import { roundOf } from '../motion';
import { movingOn } from '../shapes/motions';
import { familyOf, withInner } from '../shapes/place';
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
/** The same for shapes that move, and how long the last picture of them stays. */
const LONGEST_ROUND = 20_000;
const REST_TIME = 1000;
const MOST_PICTURES = 200;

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
export const stillAt = (svg: string, part: number, loop = loopOf(svg)): string =>
  svg.replaceAll(MOVING, (found) => {
    const [match] = found.matchAll(MOVING);
    if (match === undefined) return found;
    const { flow, time, wait, isBack } = toldIn(match);
    const rounds = Math.max(1, Math.round(loop / time));
    const way = (rounds * part - wait / time) % 1;
    return `style="stroke-dashoffset: ${String(Math.round(flow * (isBack ? way : 1 - way) * 1000) / 1000)}px"`;
  });

/** The dots of a canvas, with red in the lowest byte. */
function dotsOf(context: CanvasRenderingContext2D): Uint32Array {
  const { canvas } = context;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return new Uint32Array(data.buffer);
}

export type GifPictureOptions = Omit<PngOptions, 'area' | 'embed' | 'painter' | 'time'>;
/** The pictures one after the other, and how long all of them take. */
export type Reel = {
  readonly time: number;
  readonly count: number;
  readonly at: (i: number) => string;
  /** Whether it goes on from the last one to the first without a jump. */
  readonly loops: boolean;
};
/** How long each picture lasts at least, and how many there are at most. */
type Pace = { readonly step: number; readonly most: number };
const GIF_PACE: Pace = { step: STEP, most: MOST_PICTURES };
/** What moves on a page: the lines that flow, and the shapes that have a motion. A single picture where nothing does. */
export function reelOf(
  diagram: Diagram,
  options: GifPictureOptions = {},
  { step: least, most }: Pace = GIF_PACE,
): Reel {
  const page = diagram.pages[options.page ?? 0];
  const only = options.only && page && withInner(familyOf(page.things), options.only);
  const motions = (page === undefined ? [] : movingOn(page)).flatMap(({ id, motion }) =>
    motion === undefined || only?.has(id) === false ? [] : [motion],
  );
  if (motions.length === 0) {
    const svg = onPaper(diagram, options);
    const time = loopOf(svg);
    const count = time === 0 ? 1 : Math.max(2, Math.round(time / least));
    return { time, count, at: (i) => stillAt(svg, i / count), loops: true };
  }
  const round = Math.min(LONGEST_ROUND, roundOf(motions));
  // What does not go on by itself is looked at for a while before it begins again
  const isOnce = motions.every(({ again }) => again === undefined);
  const time = round + (isOnce ? REST_TIME : 0);
  const step = Math.max(least, time / most);
  const count = Math.max(2, Math.round(time / step));
  const drawnAt = (i: number, area?: Box): string =>
    onPaper(diagram, { ...options, area, time: Math.min(round, (time * i) / count) });
  // All are as large as what is seen on any of them
  const area = boxAround(Array.from({ length: count }, (_, i) => drawnAt(i)).flatMap(cornersIn));
  return { time, count, at: (i) => stillAt(drawnAt(i, area), i / count, time), loops: !isOnce };
}
const cornersIn = (svg: string): readonly Point[] => {
  const [x = 0, y = 0, width = 0, height = 0] =
    / viewBox="(?<box>[^"]*)"/u.exec(svg)?.groups?.['box']?.split(' ').map(Number) ?? [];
  return cornersOf({ x, y, width, height });
};

/** The drawing as a GIF file, in which the lines flow and the shapes move as in the editor. It takes a browser. A page that nothing moves on is one picture. */
export async function drawGif(diagram: Diagram, options: GifPictureOptions = {}): Promise<Blob> {
  const { scale = 1, background, ...rest } = options;
  // Where it could be seen through, what moved away would still be there
  const isBare = background === 'none' || background === 'transparent';
  const { time, count, at } = reelOf(diagram, {
    ...rest,
    background: isBare ? undefined : background,
  });
  let context = await drawnOn(at(0), scale);
  const pixels = context.canvas.width * context.canvas.height;
  // A GIF is large, and holds no more than 65,535 dots in a row
  if (pixels > MOST_PIXELS)
    context = await drawnOn(at(0), scale * Math.sqrt(MOST_PIXELS / pixels) * 0.99);
  const { width, height } = context.canvas;
  const samples = [dotsOf(context)];
  // Other colors may come only in the middle
  if (time > 0) {
    await drawnOn(at(Math.floor(count / 2)), scale, context);
    samples.push(dotsOf(context));
  }
  const writer = gifWriter({
    width,
    height,
    delay: Math.max(2, Math.round(time / count / 10)),
    samples,
  });
  // oxlint-disable-next-line no-restricted-syntax -- each is drawn on the same canvas, one after the other
  for (let i = 0; i < count; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- see above
    await drawnOn(at(i), scale, context);
    writer.add(dotsOf(context));
  }
  return writer.finish();
}
