/** What moves on a page as a video file. The browser makes the pictures small, where it can. */
import type { Diagram } from '../model';
import { reelOf, type GifPictureOptions } from './moving';
import { drawnOn } from './raster';
import type { Packet, VideoOf } from './videoFile';

export const VIDEO_KINDS = ['mp4', 'webm'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

const RATE = 30;
/** What goes round and round is shown for so long at least, in milliseconds. */
const LEAST_TIME = 4000;
/** A picture that needs none before it, so often. */
const WHOLE_EACH = 60;
const MOST_WAITING = 6;
/** The best first. The sizes that each of them may have are looked up by the browser. */
const CODECS: Readonly<Record<VideoKind, readonly string[]>> = {
  mp4: ['avc1.640034', 'avc1.64002a', 'avc1.4d0034', 'avc1.42002a'],
  webm: ['vp09.00.51.08', 'vp8'],
};
/** Lines and letters need more than a film of the same size does. */
const bitsFor = (width: number, height: number): number =>
  Math.round(Math.max(2e6, Math.min(4e7, width * height * RATE * 0.2)));

/** How the browser can make a video of that kind and size. */
async function setupFor(
  kind: VideoKind,
  width: number,
  height: number,
): Promise<VideoEncoderConfig | undefined> {
  if (typeof VideoEncoder === 'undefined') return undefined;
  const all = CODECS[kind].map(async (codec) => {
    const setup = {
      codec,
      width,
      height,
      framerate: RATE,
      bitrate: bitsFor(width, height),
    };
    const { supported } = await VideoEncoder.isConfigSupported(setup).catch(() => ({
      supported: false,
    }));
    return supported === true ? [setup] : [];
  });
  const found = await Promise.all(all);
  return found.flat()[0];
}
/** The kinds that this browser can make. Some make no MP4, as others have rights to what is in it. */
export async function videoKinds(): Promise<readonly VideoKind[]> {
  const can = await Promise.all(VIDEO_KINDS.map((kind) => setupFor(kind, 1280, 720)));
  return VIDEO_KINDS.filter((_, i) => can[i] !== undefined);
}

/** All pictures as the browser makes them small, and what it says of how. */
async function madeSmall(
  setup: VideoEncoderConfig,
  { count, draw }: { count: number; draw: (i: number) => Promise<HTMLCanvasElement> },
): Promise<{ packets: readonly Packet[]; description: Uint8Array<ArrayBuffer> | undefined }> {
  const packets: Packet[] = [];
  let description: Uint8Array<ArrayBuffer> | undefined;
  const wrong: DOMException[] = [];
  const encoder = new VideoEncoder({
    output: (chunk, told) => {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      const at = Math.round((chunk.timestamp * RATE) / 1e6);
      packets.push({ bytes, at, isWhole: chunk.type === 'key' });
      const said = told?.decoderConfig?.description;
      if (said !== undefined)
        description = ArrayBuffer.isView(said)
          ? new Uint8Array(said.buffer, said.byteOffset, said.byteLength).slice()
          : new Uint8Array(said).slice();
    },
    error: (error) => {
      wrong.push(error);
    },
  });
  encoder.configure(setup);
  try {
    // oxlint-disable-next-line no-restricted-syntax -- each is drawn on the same canvas, one after the other
    for (let i = 0; i < count && wrong.length === 0; i += 1) {
      // oxlint-disable-next-line no-await-in-loop -- see above
      const canvas = await draw(i);
      const timestamp = Math.round((i * 1e6) / RATE);
      const frame = new VideoFrame(canvas, { timestamp, duration: Math.round(1e6 / RATE) });
      encoder.encode(frame, { keyFrame: i % WHOLE_EACH === 0 });
      frame.close();
      // A browser that is slower than the drawing would hold all of the pictures
      if (encoder.encodeQueueSize > MOST_WAITING)
        // oxlint-disable-next-line no-await-in-loop -- see above
        await new Promise((resolve) => {
          encoder.addEventListener('dequeue', resolve, { once: true });
        });
    }
    await encoder.flush();
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  const [first] = wrong;
  if (first !== undefined) throw first;
  return { packets, description };
}

export type VideoOptions = GifPictureOptions & {
  /** Is told how much is done, from 0 to 1. */
  readonly onStep?: ((done: number) => void) | undefined;
};
/** The page as a video in which the lines flow and the shapes move, up to 20 seconds. It takes a browser that can make that kind: `videoKinds()`. */
export async function drawVideo(
  diagram: Diagram,
  kind: VideoKind,
  { scale = 1, onStep, ...options }: VideoOptions = {},
): Promise<Blob> {
  const { background } = options;
  const isBare = background === 'none' || background === 'transparent';
  const { time, count, at, loops } = reelOf(
    diagram,
    { ...options, background: isBare ? undefined : background },
    { step: 1000 / RATE, most: Infinity },
  );
  const context = await drawnOn(at(0), scale);
  const { canvas } = context;
  // Both kinds take even sizes only
  const even = canvas.ownerDocument.createElement('canvas');
  even.width = Math.max(2, 2 * Math.floor(canvas.width / 2));
  even.height = Math.max(2, 2 * Math.floor(canvas.height / 2));
  const paper = even.getContext('2d');
  const { width, height } = even;
  const setup = await setupFor(kind, width, height);
  if (setup === undefined || paper === null)
    throw new Error(`this browser makes no video of ${kind} in that size`);
  const rounds = loops && time > 0 ? Math.ceil(LEAST_TIME / time) : 1;
  const whole = count * rounds;
  const { packets, description } = await madeSmall(setup, {
    count: whole,
    async draw(i) {
      await drawnOn(at(i % count), scale, context);
      // What can be seen through would be black
      paper.fillStyle = '#ffffff';
      paper.fillRect(0, 0, width, height);
      paper.drawImage(canvas, 0, 0);
      onStep?.((i + 1) / whole);
      return even;
    },
  });
  const video: VideoOf = { width, height, rate: RATE, packets };
  const { mp4File, webmFile } = await import('./videoFile');
  if (kind === 'webm')
    return new Blob([webmFile(video, setup.codec === 'vp8' ? 'V_VP8' : 'V_VP9')], {
      type: 'video/webm',
    });
  if (description === undefined) throw new Error('the browser did not say how the video is made');
  return new Blob([mp4File(video, description)], { type: 'video/mp4' });
}
