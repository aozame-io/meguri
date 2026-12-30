/** How well a color can be read on another one, as the guidelines for the web (WCAG 2) count it. */
import type { Color } from './brands';
import { linear, litTo, luminanceOf, partsIn, twoDigits } from './draw/dark';

/** Red, green and blue as light, from 0 to 1. */
export type Light = readonly number[];

/** How light one is on the other, from 1 for the same to 21 for black on white. */
export function contrastOf(a: Light, b: Light): number {
  const [one, other] = [luminanceOf(a) + 0.05, luminanceOf(b) + 0.05];
  return Math.max(one, other) / Math.min(one, other);
}

/** What is seen of a color that lies on another one; nothing for one that cannot be read here. */
export function laidOn(color: string, opacity: number, below: Light): Light | undefined {
  const parts = partsIn(color);
  if (parts === undefined) return undefined;
  const share = opacity * (parts.alpha === '' ? 1 : Number.parseInt(parts.alpha, 16) / 255);
  // They are mixed as they are written, not as light
  const mixed = (one: number, i: number): number => {
    const under = below[i] ?? 0;
    return share >= 1 ? linear(one) : linear(one * share + written(under) * (1 - share));
  };
  return parts.rgb.map(mixed);
}
const written = (value: number): number =>
  value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;

export type Readable = 'AAA' | 'AA' | 'low';
/** Large letters are read with less. */
const NEEDED = { large: { AA: 3, AAA: 4.5 }, small: { AA: 4.5, AAA: 7 } } as const;
/** From 18 points on, and bold from 14 on. */
export const isLarge = (size: number, bold: boolean): boolean => size >= (bold ? 18.66 : 24);
export function readable(ratio: number, large: boolean): Readable {
  const { AA, AAA } = NEEDED[large ? 'large' : 'small'];
  return ratio >= AAA ? 'AAA' : ratio >= AA ? 'AA' : 'low';
}

/** A little more than needed, as the color is rounded. */
const ROOM = 1.02;
/** The same color, only as much lighter or darker as it needs to be read there. */
export function madeReadable(color: string, back: Light, large: boolean): Color | undefined {
  const parts = partsIn(color);
  if (parts === undefined) return undefined;
  const light = parts.rgb.map(linear);
  const needed = NEEDED[large ? 'large' : 'small'].AA * ROOM;
  const behind = luminanceOf(back) + 0.05;
  const [darker, lighter] = [behind / needed - 0.05, behind * needed - 0.05];
  const ways = luminanceOf(light) + 0.05 < behind ? [darker, lighter] : [lighter, darker];
  const wanted = ways.find((one) => one >= 0 && one <= 1);
  const found = wanted === undefined ? [behind > 0.18 ? 0 : 1] : litTo(light, wanted);
  const whole = found.length === 1 ? [0, 1, 2].map(() => found[0] ?? 0) : found;
  return `#${whole.map(twoDigits).join('')}`;
}
