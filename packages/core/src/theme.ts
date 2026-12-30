/**
 * Themes of slides: a few colors and two fonts that go together. The colors are styles of the drawing with ids of their
 * own, so that they are changed like every other style, and everything that goes by them follows.
 */
import { type Color, StyleId, sure } from './brands';
import type { ColorStyle, Styles } from './style';

/** The paper, what is written on it, its titles, and four colors for shapes. The first of them is the paper of covers. */
const THEME_COLORS = ['paper', 'ink', 'title', 'accent1', 'accent2', 'accent3', 'accent4'] as const;
export type ThemeColor = (typeof THEME_COLORS)[number];
/** The fonts of the titles, and of all else. */
export type ThemeFonts = { readonly title: string; readonly body: string };
export type SlideTheme = {
  readonly colors: Readonly<Record<ThemeColor, Color>>;
  readonly fonts: ThemeFonts;
};

const theme = (colors: string, title: string, body: string): SlideTheme => {
  const [
    paper = '#000000',
    ink = '#000000',
    heading = '#000000',
    accent1 = '#000000',
    accent2 = '#000000',
    accent3 = '#000000',
    accent4 = '#000000',
  ] = colors.split(' ').map((color) => `#${color}` as const);
  return {
    colors: { paper, ink, title: heading, accent1, accent2, accent3, accent4 },
    fonts: { title, body },
  };
};
/** What is written on the paper and on covers can be read in each, and the paper can be read on every color for shapes. */
export const THEMES = {
  plain: theme('ffffff 24292f 111418 2f5fb3 1f7a6b 9a5b13 8a3f7c', 'Helvetica', 'Helvetica'),
  night: theme('14171f e4e7ee ffffff 8fb4ff 7fd6b8 ffc27a f2a1c4', 'Helvetica', 'Helvetica'),
  forest: theme('fbfaf4 2b352d 1f4a33 2c6b48 7a6320 9c4a2c 3f6378', 'Georgia', 'Helvetica'),
  sea: theme('f5fafc 1d3340 0c4a63 0e6480 1f7467 5a5fa8 a04a4a', 'Verdana', 'Verdana'),
  dusk: theme('fff9f5 3b2a33 7a2447 a5324f a04e17 6c4a94 2d6a78', 'Georgia', 'Georgia'),
  graphite: theme('f2f2f0 26282b 26282b 3d4248 a33a22 3b6470 6b5d2e', 'Arial', 'Arial'),
} as const satisfies Readonly<Record<string, SlideTheme>>;
export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = [
  'plain',
  'night',
  'forest',
  'sea',
  'dusk',
  'graphite',
] as const satisfies readonly ThemeName[];

export const themeStyle = (color: ThemeColor): StyleId => sure(StyleId, `theme-${color}`);
const IDS: ReadonlySet<string> = new Set(THEME_COLORS.map((color) => themeStyle(color)));
export const isThemeStyle = (id: string | undefined): boolean => id !== undefined && IDS.has(id);

/** The theme that the styles of a drawing hold. A color that was deleted counts as that of the plain one. */
export function themeOf(styles: Styles | undefined): SlideTheme | undefined {
  if (styles?.fonts === undefined) return undefined;
  const { colors: known, fonts } = styles;
  const colorOf = (name: ThemeColor): Color =>
    known.find(({ id }) => id === themeStyle(name))?.color ?? THEMES.plain.colors[name];
  const colors = {
    paper: colorOf('paper'),
    ink: colorOf('ink'),
    title: colorOf('title'),
    accent1: colorOf('accent1'),
    accent2: colorOf('accent2'),
    accent3: colorOf('accent3'),
    accent4: colorOf('accent4'),
  };
  return { colors, fonts };
}

/** The styles with those of a theme: the colors where they were, or before all others. */
export function withTheme(
  styles: Styles,
  { colors, fonts }: SlideTheme,
  names: Readonly<Record<ThemeColor, string>>,
): Styles {
  const known = new Map(styles.colors.map((one) => [one.id, one]));
  const own = THEME_COLORS.map((color): ColorStyle => {
    const id = themeStyle(color);
    // A name that was given by hand stays, but the color for the dark theme was for another one
    return { id, name: known.get(id)?.name ?? names[color], color: colors[color] };
  });
  return {
    ...styles,
    fonts,
    colors: [...own, ...styles.colors.filter(({ id }) => !isThemeStyle(id))],
  };
}
