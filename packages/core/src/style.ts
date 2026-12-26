/** Styles: colors, texts and lengths with a name, that many things share. A style is changed once, and all of them follow. */
import type { TextLook } from './model';
import type { ThemeFonts } from './theme';

export type ColorStyle = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  /** What it is on dark paper. Left out, that is worked out from the color. */
  readonly dark?: string | undefined;
};
/** What a style says of a text. Its color has a style of its own. */
export type TextStyleLook = Pick<
  TextLook,
  'size' | 'family' | 'bold' | 'italic' | 'underline' | 'strike' | 'lineHeight' | 'letterSpacing'
>;
export type TextStyle = TextStyleLook & { readonly id: string; readonly name: string };
/** For the room between things and the corners of shapes, in the pixels of the drawing. */
export type LengthStyle = { readonly id: string; readonly name: string; readonly length: number };
/** The styles of a drawing. */
export type Styles = {
  readonly colors: readonly ColorStyle[];
  readonly texts: readonly TextStyle[];
  readonly lengths?: readonly LengthStyle[] | undefined;
  /** The fonts of the theme of the slides. Its colors are among the others: see theme.ts. */
  readonly fonts?: ThemeFonts | undefined;
};
/** The styles that a thing goes by, by their ids. Its look says the same, so that it can be drawn without them. */
export type Styled = {
  readonly fill?: string | undefined;
  readonly stroke?: string | undefined;
  /** For the color of the text. */
  readonly color?: string | undefined;
  readonly text?: string | undefined;
  /** For the gap in a stack. */
  readonly gap?: string | undefined;
  /** For its padding to the left and the right. */
  readonly across?: string | undefined;
  /** For its padding at the top and the bottom. */
  readonly down?: string | undefined;
  /** For how round the corners are. */
  readonly radius?: string | undefined;
};
export type StyledPart = keyof Styled;
export const LENGTH_PARTS = ['gap', 'across', 'down', 'radius'] as const satisfies StyledPart[];
export type LengthPart = (typeof LENGTH_PARTS)[number];
export const STYLED_PARTS = [
  'fill',
  'stroke',
  'color',
  'text',
  ...LENGTH_PARTS,
] as const satisfies StyledPart[];
export const NO_STYLES: Styles = { colors: [], texts: [] };

/** What a thing goes by, asked for one part after the other. */
export const styledBy = (idOf: (part: StyledPart) => string | undefined): Styled =>
  Object.fromEntries(STYLED_PARTS.map((part) => [part, idOf(part)]));
/** Those that a part of a thing can go by. */
export const stylesFor = (
  { colors, texts, lengths = [] }: Styles,
  part: StyledPart,
): readonly { readonly id: string; readonly name: string }[] =>
  part === 'text' ? texts : LENGTH_PARTS.some((one) => one === part) ? lengths : colors;
export const hasStyles = ({ colors, texts, lengths = [], fonts }: Styles): boolean =>
  colors.length + texts.length + lengths.length > 0 || fonts !== undefined;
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
}: TextStyleLook): TextStyleLook => ({
  size,
  family,
  bold,
  italic,
  underline,
  strike,
  lineHeight,
  letterSpacing,
});
