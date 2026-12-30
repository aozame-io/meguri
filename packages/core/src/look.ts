/** How shapes, lines and texts look, and how they do if nothing is said. */
import type { Border } from './border';
import type { Color } from './brands';
import type { Point } from './canvas/geometry';
import type { Effect, Mix } from './effects';
import type { Paint } from './paint';
import type { Fade, Shade } from './shade';
import type { Sketch } from './sketch';
import type { Sides } from './stack';
import type { TextFlow } from './textFlow';

export type Look = {
  /** A CSS color, or nothing for no fill. */
  readonly fill: Color | undefined;
  /** A second color that the fill runs into. */
  readonly gradient: Color | undefined;
  readonly gradientTo: 'north' | 'east' | 'south' | 'west' | 'radial';
  /** Over the fill, from the bottom up. */
  readonly paints?: readonly Paint[] | undefined;
  /** The color of a lane below its title; nothing lets the paper be seen. */
  readonly body: Color | undefined;
  readonly stroke: Color | undefined;
  readonly strokeWidth: number;
  /** The lengths of the dashes and the gaps, for a line of width 1; none for a whole line. */
  readonly dash: readonly number[];
  /** Those lengths are for a line of any width. */
  readonly dashStays?: boolean | undefined;
  /** Where the line lies, and how it looks at its ends and corners. Left out, all of it is as usual. */
  readonly border?: Border | undefined;
  /** From 0 to 1. */
  readonly opacity: number;
  readonly fade?: Fade | undefined;
  readonly rounded: boolean;
  readonly shadow: boolean;
  /** Left out, it is the usual shadow. */
  readonly shade?: Shade | undefined;
  /** More shadows, and a blur. The first lies on top. */
  readonly effects?: readonly Effect[] | undefined;
  /** How its colors mix with those below it. Left out, they lie over them. */
  readonly mix?: Mix | undefined;
  /** How much of its line is drawn, from 0 to 1, while a motion draws it. Left out, all of it, as in every file. */
  readonly drawn?: number | undefined;
  /** Drawn as if by hand. */
  readonly sketch: Sketch | undefined;
};

export type TextLook = TextFlow & {
  readonly size: number;
  readonly family: string;
  readonly color: Color;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  /** From one line to the next, in text sizes. */
  readonly lineHeight: number;
  /** Between the letters, in pixels. Less than 0, they stand closer. */
  readonly letterSpacing: number;
  readonly align: 'left' | 'center' | 'right';
  readonly valign: 'top' | 'middle' | 'bottom';
  /** Whether long lines go on below; else they run over the edge. */
  readonly wraps: boolean;
  /** Written from the bottom to the top. */
  readonly sideways: boolean;
  /** It is not shown. */
  readonly unseen?: boolean | undefined;
  /** A color behind the letters. */
  readonly back: Color | undefined;
  readonly edge?: Color | undefined;
  /** Beside, above or below the shape rather than on it: -1, 0 or 1 on each axis. */
  readonly beside: Point;
  readonly inset: Sides;
};

export const LOOK: Look = {
  fill: '#ffffff',
  gradient: undefined,
  gradientTo: 'south',
  body: undefined,
  stroke: '#000000',
  strokeWidth: 1,
  dash: [],
  opacity: 1,
  rounded: false,
  shadow: false,
  sketch: undefined,
};
export const TEXT_LOOK: TextLook = {
  size: 12,
  family: 'Helvetica',
  color: '#000000',
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  lineHeight: 1.2,
  letterSpacing: 0,
  align: 'center',
  valign: 'middle',
  wraps: true,
  sideways: false,
  back: undefined,
  beside: { x: 0, y: 0 },
  inset: { top: 2, right: 2, bottom: 2, left: 2 },
};
