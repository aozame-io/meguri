/** Slides in the colors and fonts of their theme. */
import type { Color } from '../brands';
import { chartInTheme } from '../chart';
import { isDarkPage } from '../draw/dark';
import type { Diagram, Line, Page, Shape, Thing } from '../model';
import type { Styled, Styles } from '../style';
import {
  isThemeStyle,
  themeOf,
  themeStyle,
  withTheme,
  type SlideTheme,
  type ThemeColor,
  type ThemeFonts,
} from '../theme';
import type { Editor } from './editor';

/** What new things have, and with it what nobody chose. */
const [BLACK, WHITE, FONT] = ['#000000', '#ffffff', 'Helvetica'];

/**
 * The color for the paper of a slide. One with a subtitle opens the talk or a part of it, and has that of the shapes. In a
 * dark theme that is a bright one, which would dazzle a dark room.
 */
const paperFor = ({ things }: Page, { colors }: SlideTheme): 'paper' | 'accent1' =>
  !isDarkPage({ background: colors.paper }) &&
  things.some((thing) => thing.kind === 'shape' && thing.slot === 'subtitle')
    ? 'accent1'
    : 'paper';

/** With a color of the theme there, which goes along when that is changed. */
export const inColor = <T extends Shape | Line>(
  thing: T,
  part: 'color' | 'fill' | 'stroke',
  color: ThemeColor,
  { colors }: SlideTheme,
): T => {
  const styled: Styled = { ...thing.styled, [part]: themeStyle(color) };
  return part === 'color'
    ? { ...thing, styled, textLook: { ...thing.textLook, color: colors[color] } }
    : { ...thing, styled, look: { ...thing.look, [part]: colors[color] } };
};
const inFont = <T extends Shape | Line>(thing: T, was: ThemeFonts, is: ThemeFonts): T => {
  const part = thing.kind === 'shape' && thing.slot === 'title' ? 'title' : 'body';
  const { family } = thing.textLook;
  return (family !== was[part] && family !== FONT) || family === is[part]
    ? thing
    : { ...thing, textLook: { ...thing.textLook, family: is[part] } };
};

const accentsOf = ({ colors }: SlideTheme): readonly Color[] => [
  colors.accent1,
  colors.accent2,
  colors.accent3,
  colors.accent4,
];
/** With the colors of the theme in its chart, when it is one. */
function charted<T extends Thing>(thing: T, is: SlideTheme, was?: SlideTheme): T {
  if (thing.kind !== 'shape' || thing.chart === undefined) return thing;
  const chart = chartInTheme(thing.chart, was && accentsOf(was), accentsOf(is));
  return chart === thing.chart ? thing : { ...thing, chart };
}

type Dress = { readonly theme: SlideTheme; readonly was: SlideTheme | undefined };

function dressedThing(thing: Thing, { theme, was }: Dress, paper: ThemeColor | undefined): Thing {
  if (thing.kind === 'layer') return thing;
  const fonts = was?.fonts ?? { title: FONT, body: FONT };
  const next = charted(inFont(thing, fonts, theme.fonts), theme, was);
  const { styled, textLook, look } = next;
  const isPlainText = styled?.color === undefined && textLook.color === BLACK;
  if (next.kind === 'line') {
    const line = isPlainText ? inColor(next, 'color', 'ink', theme) : next;
    const isPlain = styled?.stroke === undefined && look.stroke === BLACK;
    return isPlain ? inColor(line, 'stroke', 'ink', theme) : line;
  }
  if (next.slot !== undefined) {
    if (!isPlainText && !isThemeStyle(styled?.color)) return next;
    const color = paper === 'accent1' ? 'paper' : next.slot === 'title' ? 'title' : 'ink';
    return styled?.color === themeStyle(color) ? next : inColor(next, 'color', color, theme);
  }
  // Only what is written on the paper itself: a shape has a color of its own behind it
  return isPlainText && look.fill === undefined ? inColor(next, 'color', 'ink', theme) : next;
}

/** The slide in its theme. A background, a color or a font that was chosen by hand stays. */
export function dressed(page: Page, styles: Styles | undefined, before = styles): Page {
  const theme = themeOf(styles);
  if (theme === undefined || page.slide === undefined) return page;
  const was = themeOf(before);
  const { background } = page;
  const isFree =
    background === undefined ||
    background === WHITE ||
    [theme, was].some((one) =>
      one === undefined ? false : [one.colors.paper, one.colors.accent1].includes(background),
    );
  const paper = paperFor(page, theme);
  const dress = { theme, was };
  const things = page.things.map((thing) => dressedThing(thing, dress, isFree ? paper : undefined));
  const isSame = things.every((thing, i) => thing === page.things[i]);
  const color = isFree ? theme.colors[paper] : background;
  if (isSame && color === background) return page;
  return { ...page, background: color, things: isSame ? page.things : things };
}

/** Whether a background is one that the theme gave. */
export const isOfTheme = (background: Color | undefined, styles: Styles | undefined): boolean => {
  const theme = themeOf(styles);
  if (theme === undefined || background === undefined) return false;
  return [theme.colors.paper, theme.colors.accent1].includes(background);
};

/** Slides whose paper and charts follow the colors of the theme, when those are changed among the styles. */
export function repapered(before: Diagram, now: Diagram): Diagram {
  const [was, is] = [themeOf(before.styles), themeOf(now.styles)];
  if (before.styles === now.styles || was === undefined || is === undefined) return now;
  const pages = now.pages.map((old) => {
    if (old.slide === undefined) return old;
    const things = old.things.map((thing) => charted(thing, is, was));
    const isSame = things.every((thing, i) => thing === old.things[i]);
    const page = isSame ? old : { ...old, things };
    const { background } = page;
    const from = (['paper', 'accent1'] as const).find((one) => was.colors[one] === background);
    return from === undefined || is.colors[from] === background
      ? page
      : { ...page, background: is.colors[from] };
  });
  return pages.every((page, i) => page === now.pages[i]) ? now : { ...now, pages };
}

/** Letters of a flow chart are too small to be read from the last row. */
const [SMALL, LARGE] = [12, 20];
/** A new shape for a slide: with letters for a wall, and in the colors of the theme. */
export function shapeOnSlide(shape: Shape, { slide }: Page, styles: Styles | undefined): Shape {
  // A frame and a screen hold what is drawn, and are no part of the talk themselves
  if (slide === undefined || shape.container) return shape;
  const { textLook, look } = shape;
  const large =
    textLook.size === SMALL ? { ...shape, textLook: { ...textLook, size: LARGE } } : shape;
  const theme = themeOf(styles);
  if (theme === undefined) return large;
  const next = charted(inFont(large, theme.fonts, theme.fonts), theme);
  if (look.fill === undefined) {
    const lined = look.stroke === BLACK ? inColor(next, 'stroke', 'ink', theme) : next;
    return textLook.color === BLACK ? inColor(lined, 'color', 'ink', theme) : lined;
  }
  if (look.fill !== WHITE || look.stroke !== BLACK) return next;
  const filled = inColor(inColor(next, 'fill', 'accent1', theme), 'color', 'paper', theme);
  return { ...filled, look: { ...filled.look, stroke: undefined } };
}
export function lineOnSlide(line: Line, { slide }: Page, styles: Styles | undefined): Line {
  if (slide === undefined) return line;
  const { textLook } = line;
  const large = { ...line, textLook: { ...textLook, size: Math.max(LARGE, textLook.size) } };
  const theme = themeOf(styles);
  if (theme === undefined) return large;
  const inked = inColor(inColor(large, 'stroke', 'ink', theme), 'color', 'ink', theme);
  return inFont(inked, theme.fonts, theme.fonts);
}

export const themeCommands = (editor: Editor) => ({
  /** What the slides go by. Nothing before one is chosen. */
  theme: (): SlideTheme | undefined => themeOf(editor.diagram().styles),
  /** Gives all slides these colors and fonts. The names are for the list of the styles. */
  setTheme(theme: SlideTheme, names: Readonly<Record<ThemeColor, string>>): void {
    editor.editAll((diagram) => {
      const { styles: before = { colors: [], texts: [] } } = diagram;
      const styles = withTheme(before, theme, names);
      const pages = diagram.pages.map((page) => dressed(page, styles, before));
      return { ...diagram, styles, pages };
    });
  },
});
