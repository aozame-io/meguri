/** The colors of a Visio file: written out, or by their number in the list of the file. */
import type { Color } from '../brands';
import { elementsOf, type XmlElement } from '../file/xml';

/** Those that every file has, by their numbers. */
const USUAL: readonly Color[] = [
  '#000000',
  '#ffffff',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#ff00ff',
  '#00ffff',
  '#800000',
  '#008000',
  '#000080',
  '#808000',
  '#800080',
  '#008080',
  '#c0c0c0',
  '#e6e6e6',
  '#cdcdcd',
  '#b3b3b3',
  '#9a9a9a',
  '#808080',
  '#666666',
  '#4d4d4d',
  '#333333',
  '#1a1a1a',
];

/** The six digits of a color with their sign. */
export const hashed = (digits: string): Color | undefined =>
  /^[\da-f]{6}$/iu.test(digits) ? `#${digits.toLowerCase()}` : undefined;
const HEX = /^#[\da-f]{6}$/iu;
export type Palette = (value: string | undefined) => Color | undefined;

export function paletteOf(document: XmlElement | undefined): Palette {
  const own = new Map(
    (document === undefined ? [] : elementsOf(document, 'Colors'))
      .flatMap((list) => elementsOf(list, 'ColorEntry'))
      .map(({ attrs }) => [attrs['IX'], attrs['RGB']]),
  );
  return (value) => {
    if (value === undefined) return undefined;
    const color = HEX.test(value) ? value : (own.get(value) ?? USUAL[Number(value)]);
    return color?.startsWith('#') === true ? hashed(color.slice(1)) : undefined;
  };
}

export type Rgb = readonly [number, number, number];
export const rgbOf = (color: string): Rgb => [
  Number.parseInt(color.slice(1, 3), 16) / 255,
  Number.parseInt(color.slice(3, 5), 16) / 255,
  Number.parseInt(color.slice(5, 7), 16) / 255,
];
const hexOf = (rgb: Rgb): Color =>
  `#${rgb
    .map((part) =>
      Math.round(Math.min(1, Math.max(0, part)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** The color with some of another one in it: `part` from 0 to 1. */
export function mixed(color: string, other: string, part: number): Color {
  const [a, b] = [rgbOf(color), rgbOf(other)];
  const at = (i: 0 | 1 | 2): number => a[i] + (b[i] - a[i]) * part;
  return hexOf([at(0), at(1), at(2)]);
}

/** Another strength and brightness of the color, each as so many times what it is. */
export function changed(color: string, strength: number, brightness: number, more = 0): Color {
  const [r, g, b] = rgbOf(color);
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [light, wide] = [(high + low) / 2, high - low];
  const full = wide === 0 ? 0 : wide / (1 - Math.abs(2 * light - 1));
  const now = Math.min(1, Math.max(0, light * brightness + more));
  const reach = Math.min(1, full * strength) * (1 - Math.abs(2 * now - 1));
  const part = (value: number): number =>
    wide === 0 ? now : now + ((value - light) / wide) * reach;
  return hexOf([part(r), part(g), part(b)]);
}
