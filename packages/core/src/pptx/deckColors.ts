/** The theme of a PowerPoint file, and the colors that go by it. */
import type { Color, StyleId } from '../brands';
import { colorOf } from '../file/color';
import { elementsOf, type XmlElement } from '../file/xml';
import { themeStyle, type SlideTheme, type ThemeColor } from '../theme';
import { changed, rgbOf } from '../visio/colors';
import { allIn, into, partFrom } from './deckXml';
import { SCHEME } from './parts';

/** A color, and how much of it is there. */
export type Ink = {
  readonly color: Color;
  readonly alpha: number;
  /** What it is called in the theme, when it is that and nothing was done to it. */
  readonly scheme?: string | undefined;
};
/** The color in an element. `own` is what the theme leaves open, for a shape to say. */
type InkIn = (holder: XmlElement | undefined, own?: Ink) => Ink | undefined;

export type DeckTheme = {
  readonly inkIn: InkIn;
  /** The font behind `+mj-lt` and `+mn-lt`, or the name itself. */
  readonly font: (typeface: string) => string | undefined;
  /** What a shape asks for by its number, from 1. */
  readonly fills: readonly XmlElement[];
  readonly lines: readonly XmlElement[];
  readonly effects: readonly XmlElement[];
  readonly papers: readonly XmlElement[];
};

const SIX = /^[\da-f]{6}$/iu;
const hex = (part: number): string =>
  Math.round(Math.min(1, Math.max(0, part)) * 255)
    .toString(16)
    .padStart(2, '0');
/** A few names are shorter here than those of CSS. */
const named = (name: string): string =>
  name.replace(/^dk/u, 'dark').replace(/^lt/u, 'light').replace(/^med/u, 'medium').toLowerCase();
const NAMED: Readonly<Record<string, Color>> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  grey: '#808080',
  orange: '#ffa500',
};

/** Part 3 of the format: linear light, from 0 to 1. */
const seen = (part: number): number =>
  part <= 0.0031 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055;
const linear = (part: number): number =>
  part <= 0.0404 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
/** Some of a color, and white or black for the rest, as light mixes. */
const inLight = (color: string, part: number, rest: 0 | 1): Color => {
  const [r, g, b] = rgbOf(color).map((one) => seen(linear(one) * part + rest * (1 - part)));
  return `#${hex(r ?? 0)}${hex(g ?? 0)}${hex(b ?? 0)}`;
};
const fromHue = (hue: number, strength: number, light: number): Color => {
  const wide = strength * Math.min(light, 1 - light);
  const at = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return light - wide * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return `#${hex(at(0))}${hex(at(8))}${hex(at(4))}`;
};

function plainColor({ name, attrs }: XmlElement): Color | undefined {
  const { val = '' } = attrs;
  if (name === 'srgbClr') return SIX.test(val) ? `#${val.toLowerCase()}` : undefined;
  if (name === 'sysClr') {
    const last = attrs['lastClr'] ?? (val === 'window' ? 'ffffff' : '000000');
    return SIX.test(last) ? `#${last.toLowerCase()}` : undefined;
  }
  if (name === 'prstClr') return NAMED[val] ?? colorOf(named(val));
  if (name === 'scrgbClr') {
    const [r, g, b] = [attrs['r'], attrs['g'], attrs['b']].map((part) => seen(partFrom(part) ?? 0));
    return `#${hex(r ?? 0)}${hex(g ?? 0)}${hex(b ?? 0)}`;
  }
  return name === 'hslClr'
    ? fromHue(
        (Number(attrs['hue'] ?? 0) / 60_000) % 360 || 0,
        partFrom(attrs['sat']) ?? 0,
        partFrom(attrs['lum']) ?? 0,
      )
    : undefined;
}

const CHANGES: Readonly<Record<string, (color: string, part: number) => Color>> = {
  tint: (color, part) => inLight(color, part, 1),
  shade: (color, part) => inLight(color, part, 0),
  lumMod: (color, part) => changed(color, 1, part),
  lumOff: (color, part) => changed(color, 1, 1, part),
  satMod: (color, part) => changed(color, part, 1),
  gray: (color) => changed(color, 0, 1),
};
/** What is to be done to a color, one after the other. */
function worked(ink: Ink, changes: readonly XmlElement[]): Ink {
  return changes.reduce<Ink>((now, { name, attrs }) => {
    const part = partFrom(attrs['val']) ?? 1;
    if (name === 'alpha') {
      const { color, scheme } = now;
      return { color, scheme, alpha: Math.min(1, Math.max(0, part)) };
    }
    // A name of CSS cannot be worked with
    if (!now.color.startsWith('#')) return now;
    const color = Object.hasOwn(CHANGES, name) ? CHANGES[name]?.(now.color, part) : undefined;
    return color === undefined ? now : { color, alpha: now.alpha };
  }, ink);
}

/** An empty name is as good as none. */
const nameIn = (name: string | undefined): string | undefined => (name === '' ? undefined : name);
const COLORS = new Set(['srgbClr', 'sysClr', 'schemeClr', 'prstClr', 'scrgbClr', 'hslClr']);
/** `map` says for the slides of a master which color of the theme is the paper, and which the ink. */
export function deckTheme(
  file: XmlElement | undefined,
  map: Readonly<Record<string, string>>,
): DeckTheme {
  const parts = into(file, 'themeElements');
  const base = new Map(
    allIn(into(parts, 'clrScheme')).map((one) => {
      const [color] = elementsOf(one);
      return [one.name, color && plainColor(color)];
    }),
  );
  const inkIn: InkIn = (holder, own) => {
    const element = allIn(holder).find(({ name }) => COLORS.has(name));
    if (element === undefined) return undefined;
    const { val = '' } = element.attrs;
    if (element.name === 'schemeClr' && val === 'phClr')
      return own && worked(own, elementsOf(element));
    const isScheme = element.name === 'schemeClr';
    const color = isScheme ? base.get(map[val] ?? val) : plainColor(element);
    if (color === undefined) return undefined;
    const ink = { color, alpha: 1, ...(isScheme ? { scheme: map[val] ?? val } : {}) };
    return worked(ink, elementsOf(element));
  };
  const fonts = into(parts, 'fontScheme');
  const fontIn = (name: string): string | undefined =>
    nameIn(into(fonts, name, 'latin')?.attrs['typeface']);
  const [major, minor] = [fontIn('majorFont'), fontIn('minorFont')];
  const listIn = (name: string): XmlElement[] => allIn(into(parts, 'fmtScheme', name));
  return {
    inkIn,
    font: (typeface) =>
      typeface.startsWith('+mj') ? major : typeface.startsWith('+mn') ? minor : nameIn(typeface),
    fills: listIn('fillStyleLst'),
    lines: listIn('lnStyleLst'),
    effects: listIn('effectStyleLst'),
    papers: listIn('bgFillStyleLst'),
  };
}

const NAMES = ['paper', 'ink', 'title', 'accent1', 'accent2', 'accent3', 'accent4'] as const;
/** What a color of the slides is called here, by what it is called there. A title often has the color of all else. */
const byScheme = (
  map: Readonly<Record<string, string>>,
  scheme: string | undefined,
): ThemeColor[] =>
  scheme === undefined
    ? []
    : NAMES.filter((name) => (map[SCHEME[name]] ?? SCHEME[name]) === scheme);
/** The style of the drawing that an ink goes by, if its color is that of the style. */
export type StyleOf = (ink: Ink | undefined, isTitle?: boolean) => StyleId | undefined;
export const stylesBy =
  (theme: SlideTheme | undefined, map: Readonly<Record<string, string>>): StyleOf =>
  (ink, isTitle = false) => {
    if (theme === undefined || ink?.scheme === undefined) return undefined;
    const known = byScheme(map, ink.scheme);
    const name = (isTitle ? (['title', ...known] as const) : known).find(
      (one) => theme.colors[one] === ink.color,
    );
    return name && themeStyle(name);
  };
