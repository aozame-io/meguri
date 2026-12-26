/** What a PowerPoint file is written with: its elements, its lengths and its colors. */
import { el, type XmlElement, type XmlNode } from '../file/xml';
import { themeStyle, type SlideTheme, type ThemeColor } from '../theme';

type Value = string | number | boolean | undefined;
/** An element. What has no value is left out, and `true` is 1. */
export const x = (
  name: string,
  attrs: Readonly<Record<string, Value>> = {},
  ...children: readonly (XmlNode | undefined)[]
): XmlElement =>
  el(
    name,
    Object.fromEntries(
      Object.entries(attrs).flatMap(([key, value]) =>
        value === undefined
          ? []
          : [[key, value === true ? '1' : value === false ? '0' : `${value}`]],
      ),
    ),
    children.filter((child) => child !== undefined),
  );

/** The lengths of the format: 9525 for a pixel, at 96 of them to an inch. */
export const emu = (pixels: number): number => Math.round(pixels * 9525);
/** Hundredths of a point, for letters. */
export const points = (pixels: number): number => Math.round(pixels * 75);
/** Angles are in parts of 60,000 of a degree. */
export const degrees = (angle: number): number =>
  Math.round((((angle % 360) + 360) % 360) * 60_000);
/** Parts of a whole are counted to 100,000. */
export const share = (part: number): number => Math.round(part * 100_000);

/** What the colors of a theme are called in the file. */
export const SCHEME: Readonly<Record<ThemeColor, string>> = {
  paper: 'bg1',
  ink: 'tx1',
  title: 'tx2',
  accent1: 'accent1',
  accent2: 'accent2',
  accent3: 'accent3',
  accent4: 'accent4',
};
const NAMES = ['paper', 'ink', 'title', 'accent1', 'accent2', 'accent3', 'accent4'] as const;

const HEX = /^#(?<digits>[\da-f]{3,8})$/iu;
const RGB =
  /^rgba?\(\s*(?<r>\d+)[\s,]+(?<g>\d+)[\s,]+(?<b>\d+)(?:[\s,/]+(?<alpha>[\d.]+))?\s*\)$/iu;
/** Six digits, and how much of the color is there. A color that cannot be read is black. */
function digitsOf(color: string): { digits: string; alpha: number } {
  const parts = RGB.exec(color)?.groups;
  if (parts !== undefined) {
    const digits = [parts['r'], parts['g'], parts['b']].map((part) =>
      Math.min(255, Number(part)).toString(16).padStart(2, '0'),
    );
    return { digits: digits.join('').toUpperCase(), alpha: Number(parts['alpha'] ?? 1) };
  }
  const hex = HEX.exec(color)?.groups?.['digits'] ?? '000000';
  const whole = hex.length < 5 ? hex.replaceAll(/./gu, '$&$&') : hex;
  const alpha = whole.length === 8 ? Number.parseInt(whole.slice(6), 16) / 255 : 1;
  return { digits: whole.slice(0, 6).padEnd(6, '0').toUpperCase(), alpha };
}

/** A color. `style` is the one of the drawing that it goes by: one of the theme stays one, and follows it. */
export function colorOf(
  color: string,
  {
    alpha = 1,
    style,
    theme,
  }: { alpha?: number; style?: string | undefined; theme?: SlideTheme | undefined } = {},
): XmlElement {
  const name = NAMES.find((one) => themeStyle(one) === style);
  const { digits, alpha: own } = digitsOf(color);
  const seen = alpha * own;
  const faint = seen >= 1 ? undefined : x('a:alpha', { val: share(Math.max(0, seen)) });
  return name !== undefined && theme?.colors[name] === color
    ? x('a:schemeClr', { val: SCHEME[name] }, faint)
    : x('a:srgbClr', { val: digits }, faint);
}
export const filled = (color: XmlElement | undefined): XmlElement =>
  color === undefined ? x('a:noFill') : x('a:solidFill', {}, color);
