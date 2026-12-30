/** What a drawing says to whoever builds it: that a shape is ready, what to mind there, and how far apart two of them are. */
import type { ThingId } from './brands';

/** What a note shows of the look of its shape, in the words of CSS. */
export const TELLS = ['size', 'fill', 'stroke', 'corners', 'text', 'layout'] as const;
export type Tell = (typeof TELLS)[number];
export type Note = {
  readonly text: string;
  readonly tells: readonly Tell[];
};
export type Handed = {
  /** Whether it can be built as it is. */
  readonly ready?: boolean | undefined;
  readonly note?: Note | undefined;
};
/** The distance between two shapes, which stays on the drawing. */
export type Measured = { readonly from: ThingId; readonly to: ThingId };

/** Each thing once and in our order. One that says nothing is none. */
export function soundNote({ text, tells }: Note): Note | undefined {
  const all = TELLS.filter((tell) => tells.includes(tell));
  return text.trim() === '' && all.length === 0 ? undefined : { text, tells: all };
}
export const isBetween = ({ from, to }: Measured, one: string, other: string): boolean =>
  (from === one && to === other) || (from === other && to === one);
