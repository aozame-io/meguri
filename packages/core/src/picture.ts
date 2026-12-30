/** Pictures in shapes: which part of one is shown, and how that lies in the box of its shape. */
import type { PageId } from './brands';
import type { Box } from './canvas/geometry';
import type { Film } from './film';
import type { Sides } from './stack';
import type { Tone } from './tone';

/** `cover` fills the box and lets go of what does not fit, `stretch` pulls the picture to the form of the box. */
export type Fit = 'cover' | 'stretch';
export type Pictured = {
  /** A picture, as a `data:` address. */
  readonly image: string | undefined;
  /** The page of the drawing that it is a picture of. It is drawn anew when that page is changed. */
  readonly shows?: PageId | undefined;
  /** The video that the picture is from. */
  readonly film?: Film | undefined;
  /** Left out, all of the picture is seen, and there may be room beside it. */
  readonly fit?: Fit | undefined;
  /** What is cut off at each side, as parts of the whole width and height. */
  readonly crop?: Sides | undefined;
  /** How light and how colorful it is shown. */
  readonly tone?: Tone | undefined;
  /** It is as large as this and stands at a side of the shape, beside its text. Left out, it is as large as the shape. */
  readonly small?: Small | undefined;
};
export const ACROSS = ['left', 'center', 'right'] as const;
export const DOWN = ['top', 'middle', 'bottom'] as const;
export type Small = {
  readonly width: number;
  readonly height: number;
  readonly align: (typeof ACROSS)[number];
  readonly valign: (typeof DOWN)[number];
  /** How far it stays away from the edge. Left out, a little. */
  readonly room?: number;
};
const ROOM = 7;
const placed = (at: number, left: number, room = ROOM): number =>
  [room, left / 2, left - room][at] ?? 0;
/** Where the picture stands in a shape of that size, from its corner. */
export function pictureBox({ small }: Pictured, size: { width: number; height: number }): Box {
  if (small === undefined) return { x: 0, y: 0, width: size.width, height: size.height };
  const { width, height } = small;
  return {
    x: placed(ACROSS.indexOf(small.align), size.width - width, small.room),
    y: placed(DOWN.indexOf(small.valign), size.height - height, small.room),
    width,
    height,
  };
}

export const NO_CROP: Sides = { top: 0, right: 0, bottom: 0, left: 0 };
/** Something of the picture has to stay. */
const LEAST = 0.01;

/** Two opposite sides, between nothing and nearly all. */
function pair(first: number, second: number): [number, number] {
  const start = Math.min(1 - LEAST, Math.max(0, first));
  return [start, Math.min(1 - LEAST - start, Math.max(0, second))];
}
/** A crop that leaves something, or none where nothing is cut off. */
export function soundCrop(crop: Sides): Sides | undefined {
  const [top, bottom] = pair(crop.top, crop.bottom);
  const [left, right] = pair(crop.left, crop.right);
  return Math.max(top, bottom, left, right) < 1e-6 ? undefined : { top, right, bottom, left };
}

/** Where all of the picture would be, when the box shows what the crop leaves of it. */
export function wholeOf(box: Box, crop: Sides = NO_CROP): Box {
  const width = box.width / (1 - crop.left - crop.right);
  const height = box.height / (1 - crop.top - crop.bottom);
  return { x: box.x - crop.left * width, y: box.y - crop.top * height, width, height };
}
/** The box that shows what a crop leaves of the whole picture. */
export const boxIn = (whole: Box, crop: Sides = NO_CROP): Box => ({
  x: whole.x + crop.left * whole.width,
  y: whole.y + crop.top * whole.height,
  width: whole.width * (1 - crop.left - crop.right),
  height: whole.height * (1 - crop.top - crop.bottom),
});
/** The crop with which a box shows its part of the whole picture. */
export const cropFor = (whole: Box, box: Box): Sides | undefined =>
  whole.width === 0 || whole.height === 0
    ? undefined
    : soundCrop({
        left: (box.x - whole.x) / whole.width,
        top: (box.y - whole.y) / whole.height,
        right: (whole.x + whole.width - box.x - box.width) / whole.width,
        bottom: (whole.y + whole.height - box.y - box.height) / whole.height,
      });

/** Only a picture that is in the file: an address would be fetched by whoever opens it. */
export const isPicture = (address: string): boolean => /^data:image\/[\w.+-]+[;,]/u.test(address);
