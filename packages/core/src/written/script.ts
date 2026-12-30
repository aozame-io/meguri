/** What a sequence diagram says, from the top to the bottom, before it has any places. */
import type { Color } from '../brands';

export type Player = {
  readonly id: string;
  readonly label: string;
  /** What stands over the name, such as a person: a form of the list of shapes. */
  readonly figure?: string | undefined;
  /** Nobody, but where messages come from or go to that others have no part in. It is not seen. */
  readonly isOutside?: boolean | undefined;
};
/** Players that belong together, with a color behind them. */
export type Company = {
  readonly label: string;
  readonly fill: Color | undefined;
  readonly players: readonly string[];
};
export type Message = {
  readonly kind: 'message';
  readonly from: string;
  readonly to: string;
  readonly label: string;
  /** What stands before it where messages are counted. */
  readonly number?: string | undefined;
  /** What stands at its ends: a key of `ARROW_KEYS`. */
  readonly start: string;
  readonly end: string;
  readonly isDashed: boolean;
  readonly stroke?: Color | undefined;
  /** Whether the one it comes to begins to work with it, or the one it comes from ends. */
  readonly begins: boolean;
  readonly ends: boolean;
};
/** What is written on the line of a message. */
export const writtenOn = ({ label, number }: Message): string => {
  if (number === undefined) return label;
  return label === '' ? number : `${number}. ${label}`;
};
export type Note = {
  readonly kind: 'note';
  readonly side: 'left' | 'right' | 'over';
  readonly of: readonly string[];
  readonly label: string;
};
export type Step =
  | Message
  | Note
  /** Someone begins or ends to work. */
  | { readonly kind: 'work'; readonly id: string; readonly begins: boolean }
  /** With the next message to or from them, someone comes or goes. */
  | { readonly kind: 'comes'; readonly id: string }
  | { readonly kind: 'goes'; readonly id: string }
  /** A frame around the steps up to its `close`, or a color behind them. */
  | {
      readonly kind: 'open';
      readonly word: string;
      readonly label: string;
      readonly fill?: Color | undefined;
    }
  /** The next part of the frame that is open. */
  | { readonly kind: 'part'; readonly label: string }
  | { readonly kind: 'close' };

export type Script = {
  readonly players: readonly Player[];
  readonly companies: readonly Company[];
  readonly steps: readonly Step[];
};
