/** The colors in CSS, written in another way. */
import { labOf, linear, partsOf } from '../draw/dark';

export const COLOR_WAYS = ['hex', 'rgb', 'hsl', 'oklch'] as const;
export type ColorWay = (typeof COLOR_WAYS)[number];

const round = (value: number, places = 0): string => {
  const by = 10 ** places;
  // Without the sign of a zero from below
  return String(Math.round(value * by) / by + 0);
};
/** Around the circle of the colors, from 0 to 360. */
const turnOf = (degrees: number): string => round((degrees + 360) % 360);

function hslOf([r = 0, g = 0, b = 0]: readonly number[]): string {
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [light, wide] = [(high + low) / 2, high - low];
  const full = wide === 0 ? 0 : wide / (1 - Math.abs(2 * light - 1));
  const sixths =
    wide === 0
      ? 0
      : high === r
        ? (g - b) / wide
        : high === g
          ? (b - r) / wide + 2
          : (r - g) / wide + 4;
  return `${turnOf(sixths * 60)} ${round(full * 100)}% ${round(light * 100)}%`;
}
function oklchOf(rgb: readonly number[]): string {
  const [light, a, b] = labOf(rgb.map(linear));
  const strong = Math.hypot(a, b);
  // A gray has no place on the circle
  const turn = strong < 0.0005 ? '0' : turnOf((Math.atan2(b, a) * 180) / Math.PI);
  return `${round(light * 100, 1)}% ${round(strong, 3)} ${turn}`;
}
const WAYS: Readonly<Record<Exclude<ColorWay, 'hex'>, (rgb: readonly number[]) => string>> = {
  rgb: (rgb) => rgb.map((part) => round(part * 255)).join(' '),
  hsl: hslOf,
  oklch: oklchOf,
};

/** A note, a name in quotes, or a color: the first two are only here so that a color in them is left alone. */
const COLORS =
  /\/\*[\s\S]*?\*\/|"[^"]*"|#[\da-f]{3,8}\b|rgb\((?<parts>\d+ \d+ \d+) \/ (?<percent>[\d.]+)%\)/giu;

/** `hex` leaves the text as it is. */
export function withColorsIn(css: string, way: ColorWay): string {
  if (way === 'hex') return css;
  return css.replaceAll(COLORS, (found: string, parts?: string, percent?: string): string => {
    if (parts !== undefined && percent !== undefined) {
      const rgb = parts.split(' ').map((part) => Number(part) / 255);
      return `${way}(${WAYS[way](rgb)} / ${percent}%)`;
    }
    const color = found.startsWith('#') ? partsOf(found) : undefined;
    if (color === undefined) return found;
    const { rgb, alpha } = color;
    const seen = alpha === '' ? 1 : Number.parseInt(alpha, 16) / 255;
    return `${way}(${WAYS[way](rgb)}${seen === 1 ? '' : ` / ${round(seen * 100)}%`})`;
  });
}
