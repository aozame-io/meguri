/** Styles: colors and texts with a name, that many things share. A style is changed once, and all of them follow. */
import type { TextLook } from './model';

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
/** The styles of a drawing. */
export type Styles = {
  readonly colors: readonly ColorStyle[];
  readonly texts: readonly TextStyle[];
};
/** The styles that a thing goes by, by their ids. Its look says the same, so that it can be drawn without them. */
export type Styled = {
  readonly fill?: string | undefined;
  readonly stroke?: string | undefined;
  /** For the color of the text. */
  readonly color?: string | undefined;
  readonly text?: string | undefined;
};
export const NO_STYLES: Styles = { colors: [], texts: [] };
