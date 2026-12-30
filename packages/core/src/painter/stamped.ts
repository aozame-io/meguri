/** What the browser draws for the graphics card: letters and pictures. */
import type { Look } from './looks';

/** Letters of one look beside each other. */
export type Letters = {
  readonly text: string;
  readonly look: Look;
  /** The lines under them and through them. */
  readonly lines?: string;
  /** How far they stand below the ones before. */
  readonly drop: number;
};
/** What the browser draws onto a texture. */
export type Stamped =
  | {
      readonly kind: 'text';
      readonly x: number;
      readonly y: number;
      readonly anchor: string;
      readonly pieces: readonly Letters[];
      /** Forms of letters that only a drawing of the browser has, as CSS. */
      readonly style?: string | undefined;
    }
  | {
      readonly kind: 'image';
      readonly href: string;
      readonly fit: string;
      /** What `feColorMatrix` does with its colors. */
      readonly tone: readonly number[] | undefined;
      readonly box: readonly [x: number, y: number, width: number, height: number];
    };
