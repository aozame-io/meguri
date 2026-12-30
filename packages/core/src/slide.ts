/** Slides: pages of a fixed size that are shown one after the other, and the places on them that wait for a text. */
import type { Box } from './canvas/geometry';

/** What makes a page a slide: how large it is, in the pixels of the drawing. */
export type Slide = { readonly width: number; readonly height: number };

/** Those of other programs: 13⅓ × 7½ and 10 × 7½ inches. */
export const SLIDE_SIZES = {
  wide: { width: 1280, height: 720 },
  standard: { width: 960, height: 720 },
} as const satisfies Readonly<Record<string, Slide>>;
export type SlideSize = keyof typeof SLIDE_SIZES;
export const slideSizeOf = ({ width, height }: Slide): SlideSize | undefined =>
  (['wide', 'standard'] as const).find(
    (name) => SLIDE_SIZES[name].width === width && SLIDE_SIZES[name].height === height,
  );

const [LEAST, MOST] = [96, 10_000];
const sound = (length: number): number => Math.min(MOST, Math.max(LEAST, length));
export const soundSlide = ({ width, height }: Slide): Slide => ({
  width: sound(width),
  height: sound(height),
});

/** What the text of a shape is for its slide. The layouts go by it, and while it is empty the editor says what belongs there. */
export const SLOTS = ['title', 'subtitle', 'body'] as const;
export type Slot = (typeof SLOTS)[number];

/** The parts of the width and height of the slide: from the left, from the top, how wide, how high. */
export type Part = readonly [x: number, y: number, width: number, height: number];
/** Below the title, where a text stands that has no other beside it. */
export const BELOW_TITLE: Part = [0.07, 0.25, 0.86, 0.66];
export const boxOn = ({ width, height }: Slide, [x, y, wide, high]: Part): Box => ({
  x: Math.round(x * width),
  y: Math.round(y * height),
  width: Math.round(wide * width),
  height: Math.round(high * height),
});

/** The slide on the sheet: its corner is where the sheet begins. */
export const slideBox = ({ slide }: { readonly slide?: Slide | undefined }): Box | undefined =>
  slide && { x: 0, y: 0, ...slide };
/** The paper of a slide that says no color. */
export const SLIDE_PAPER = '#ffffff';
