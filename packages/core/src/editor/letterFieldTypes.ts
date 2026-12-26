/** What the field a text is typed in is asked for, and what it does. */
import type { RichText, TextLook } from '../model';
import type { Letters, LetterSign, LettersSeen } from '../runs';

export type LetterField = {
  readonly element: HTMLElement;
  text: () => RichText;
  /** How the chosen letters look. */
  seen: () => LettersSeen;
  /** Gives the chosen letters another look, or those that are typed next. `undefined` makes them as the rest is. */
  change: (letters: Letters | undefined) => void;
  toggle: (sign: LetterSign) => void;
  /** Puts the chosen lines of a list a step further in or out. False where there is no list. */
  indent: (by: 1 | -1) => boolean;
  /** Takes the sign away from the line that the typing is at the start of. False where there is none. */
  unlist: () => boolean;
  /** Takes the last typing back, or does it again. */
  step: (by: -1 | 1) => void;
  /** Shows the text, which is not in the field while that waits. */
  show: () => void;
  /** The keyboard comes to it, with all of the text chosen the first time. */
  focus: () => void;
  destroy: () => void;
};
export type FieldOptions = {
  page: Document;
  text: RichText;
  look: TextLook;
  /** The text is another one, or has another size. */
  onInput: () => void;
  /** Other letters are chosen, or they look another way. */
  onChoose: () => void;
  /** Whether it is only there so that the first letter lands in it. */
  isWaiting: () => boolean;
  /** That letter is on its way, from the keyboard, an input method or a list of signs. */
  onFirst: () => void;
};
