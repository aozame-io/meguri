/** Styles: colors, texts, lengths, words and switches with a name, that many things share. A style is changed once, and all of them follow. */
import type { Color, ModeId, StyleId } from './brands';
import type { TextLook } from './model';
import type { StyledFlow } from './textFlow';
import type { ThemeFonts } from './theme';

/** What a style is in the modes of the drawing, by their ids. What is left out is as it is without a mode. */
export type Values<T> = { readonly [K in keyof T]?: T[K] | undefined };
type InModes<T> = { readonly modes?: Readonly<Record<ModeId, Values<T>>> | undefined };
/** A set of values that the styles can have, as for a dark app or for another language. */
export type Mode = { readonly id: ModeId; readonly name: string };
export type ColorStyle = InModes<{ readonly color: Color; readonly dark: Color }> & {
  readonly id: StyleId;
  readonly name: string;
  readonly color: Color;
  /** What it is on dark paper. Left out, that is worked out from the color. */
  readonly dark?: Color | undefined;
};
/** What a style says of a text. Its color has a style of its own. */
export type TextStyleLook = Pick<
  TextLook,
  'size' | 'family' | 'bold' | 'italic' | 'underline' | 'strike' | 'lineHeight' | 'letterSpacing'
> &
  StyledFlow;
export type TextStyle = InModes<TextStyleLook> &
  TextStyleLook & { readonly id: StyleId; readonly name: string };
/** For the room between things, the corners of shapes, their size and more, in the pixels of the drawing. */
export type LengthStyle = InModes<{ readonly length: number }> & {
  readonly id: StyleId;
  readonly name: string;
  readonly length: number;
};
/** What things say. */
export type WordStyle = InModes<{ readonly words: string }> & {
  readonly id: StyleId;
  readonly name: string;
  readonly words: string;
};
/** Whether things are seen. */
export type SwitchStyle = InModes<{ readonly on: boolean }> & {
  readonly id: StyleId;
  readonly name: string;
  readonly on: boolean;
};
/** The styles of a drawing. */
export type Styles = {
  readonly colors: readonly ColorStyle[];
  readonly texts: readonly TextStyle[];
  readonly lengths?: readonly LengthStyle[] | undefined;
  readonly words?: readonly WordStyle[] | undefined;
  readonly switches?: readonly SwitchStyle[] | undefined;
  readonly modes?: readonly Mode[] | undefined;
  /** The mode that all is in which lies in no frame with another one. */
  readonly mode?: ModeId | undefined;
  /** The fonts of the theme of the slides. Its colors are among the others: see theme.ts. */
  readonly fonts?: ThemeFonts | undefined;
};
/** The styles that a thing goes by, by their ids. Its look says the same, so that it can be drawn without them. */
export type Styled = {
  readonly fill?: StyleId | undefined;
  readonly stroke?: StyleId | undefined;
  /** For the color of the text. */
  readonly color?: StyleId | undefined;
  readonly text?: StyleId | undefined;
  /** For the gap in a stack. */
  readonly gap?: StyleId | undefined;
  /** For its padding to the left and the right. */
  readonly across?: StyleId | undefined;
  /** For its padding at the top and the bottom. */
  readonly down?: StyleId | undefined;
  /** For how round the corners are. */
  readonly radius?: StyleId | undefined;
  readonly width?: StyleId | undefined;
  readonly height?: StyleId | undefined;
  /** For how thick its line is. */
  readonly strokeWidth?: StyleId | undefined;
  /** For how much of it is seen, in percent. */
  readonly opacity?: StyleId | undefined;
  /** For what it says. */
  readonly words?: StyleId | undefined;
  /** For whether it is seen. */
  readonly shown?: StyleId | undefined;
};
export type StyledPart = keyof Styled;
export const LENGTH_PARTS = [
  'gap',
  'across',
  'down',
  'radius',
  'width',
  'height',
  'strokeWidth',
  'opacity',
] as const satisfies StyledPart[];
export type LengthPart = (typeof LENGTH_PARTS)[number];
export const STYLED_PARTS = [
  'fill',
  'stroke',
  'color',
  'text',
  ...LENGTH_PARTS,
  'words',
  'shown',
] as const satisfies StyledPart[];
export const NO_STYLES: Styles = { colors: [], texts: [] };

/** What a thing goes by, asked for one part after the other. */
export const styledBy = (idOf: (part: StyledPart) => string | undefined): Styled =>
  Object.fromEntries(STYLED_PARTS.map((part) => [part, idOf(part)]));
/** Those that a part of a thing can go by. */
export const stylesFor = (
  { colors, texts, lengths = [], words = [], switches = [] }: Styles,
  part: StyledPart,
): readonly { readonly id: StyleId; readonly name: string }[] => {
  if (part === 'text') return texts;
  if (part === 'words') return [...words, ...lengths];
  if (part === 'shown') return switches;
  return LENGTH_PARTS.some((one) => one === part) ? lengths : colors;
};
export const hasStyles = (styles: Styles): boolean =>
  stylesIn(styles).length + (styles.modes?.length ?? 0) > 0 || styles.fonts !== undefined;
/** All of them, whatever they are for. */
export const stylesIn = ({
  colors,
  texts,
  lengths = [],
  words = [],
  switches = [],
}: Styles): readonly { readonly id: StyleId; readonly name: string }[] => [
  ...colors,
  ...texts,
  ...lengths,
  ...words,
  ...switches,
];
/** What they have in common. */
export type AnyStyle = InModes<object> & { readonly id: StyleId; readonly name: string };
const some = <T>(all: readonly T[]): readonly T[] | undefined =>
  all.length === 0 ? undefined : all;
/** The same change for each of them, whatever it is for. */
export const eachStyle = (
  { colors, texts, lengths, words, switches, ...rest }: Styles,
  change: <T extends AnyStyle>(styles: readonly T[]) => T[],
): Styles => ({
  ...rest,
  colors: change(colors),
  texts: change(texts),
  lengths: some(change(lengths ?? [])),
  words: some(change(words ?? [])),
  switches: some(change(switches ?? [])),
});
/** What a thing goes by for its look. What it says, how things lie in it and whether it is seen stay its own. */
const OWN: ReadonlySet<StyledPart> = new Set([
  'gap',
  'across',
  'down',
  'width',
  'height',
  'words',
  'shown',
]);
export const styledLike = (own: Styled | undefined, from: Styled | undefined): Styled =>
  styledBy((part) => (OWN.has(part) ? own : from)?.[part]);
/** What a style says of a text, without its name. */
export const textStyleOf = ({
  size,
  family,
  bold,
  italic,
  underline,
  strike,
  lineHeight,
  letterSpacing,
  letterCase,
  paragraphGap,
  firstIndent,
  weight,
  underlineAs,
  underlineThick,
  underlineBelow,
  underlineColor,
  letterForms,
  axes,
  fontSource,
}: TextStyleLook): TextStyleLook => ({
  size,
  family,
  bold,
  italic,
  underline,
  strike,
  lineHeight,
  letterSpacing,
  letterCase,
  paragraphGap,
  firstIndent,
  weight,
  underlineAs,
  underlineThick,
  underlineBelow,
  underlineColor,
  letterForms,
  axes,
  fontSource,
});
