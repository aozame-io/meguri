/** What a shadow looks like, where it is not the usual one. */
import type { Color } from './brands';
export type Shade = {
  readonly color: Color;
  /** From 0 to 1. */
  readonly opacity: number;
  /** How far it lies to the right of the shape, and below it. */
  readonly x: number;
  readonly y: number;
  /** How wide its edge fades out, as in the CSS `box-shadow`. */
  readonly blur: number;
};

export const SHADE: Shade = { color: '#000000', opacity: 0.25, x: 2, y: 3, blur: 0 };
/** The furthest that a shadow lies away, and its widest edge. */
export const MOST_SHADE = 200;

const within = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));
/** With numbers that can be drawn, whatever a file says. */
export const soundShade = ({ color, opacity, x, y, blur }: Shade): Shade => ({
  color,
  opacity: within(opacity, 0, 1),
  x: within(x, -MOST_SHADE, MOST_SHADE),
  y: within(y, -MOST_SHADE, MOST_SHADE),
  blur: within(blur, 0, MOST_SHADE),
});

type Shaded = { readonly shadow: boolean; readonly shade?: Shade | undefined };
/** How far a shadow of its own reaches beyond the shape; the usual one is within the edge that every shape has. */
export const shadeReach = ({ shadow, shade }: Shaded): number =>
  shadow && shade !== undefined
    ? Math.max(Math.abs(shade.x), Math.abs(shade.y)) + shade.blur * 1.5
    : 0;

/** How much of a fill, an edge and a text is there, from 0 to 1. What is left out is there as a whole. */
export type Fade = {
  readonly fill?: number | undefined;
  readonly stroke?: number | undefined;
  readonly text?: number | undefined;
};
