/** Texts of which each piece can have a look of its own. */
import type { Color } from './brands';
import type { ListKind } from './lists';

/** A piece of a text with one look. What is left out is as the whole text is. */
export type Run = {
  readonly text: string;
  readonly bold?: boolean | undefined;
  readonly italic?: boolean | undefined;
  readonly underline?: boolean | undefined;
  readonly strike?: boolean | undefined;
  readonly color?: Color | undefined;
  readonly size?: number | undefined;
  readonly family?: string | undefined;
  /** A color behind these letters. */
  readonly back?: Color | undefined;
  /** Small, below or above the others. */
  readonly level?: 'sub' | 'sup' | undefined;
  /** For the line that begins with it, or for the cell where the line has several, apart by tabs. */
  readonly align?: 'left' | 'center' | 'right' | undefined;
  /** The same for a line with a dot or a number before it, and for how many steps further in it stands. */
  readonly list?: ListKind | undefined;
  readonly depth?: number | undefined;
  /** Room above its line, and below it when it is the last one, in pixels. */
  readonly above?: number | undefined;
  readonly below?: number | undefined;
  /** The color of the lines around the cells of its line. */
  readonly cell?: string | undefined;
  /** A color behind the whole cell that these letters are in, or that begins with this tab. */
  readonly cellBack?: Color | undefined;
  /** The cell that begins with this tab is one with that before it. */
  readonly merged?: boolean | undefined;
  /** The cell of this letter or tab is one with that in the row above. */
  readonly upward?: boolean | undefined;
};
/** A text with its line breaks (`\n`) in it. */
export type RichText = readonly Run[];
