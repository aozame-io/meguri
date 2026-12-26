/**
 * The field a text is typed in, with each letter as it looks. The browser does the typing, with its input methods and
 * its dictation, and what stands in the field then is read back. Only other letters are written into it by us.
 */
import { plain, type RichText, type TextLook } from '../model';
import {
  keptLook,
  lettersSeen,
  spliced,
  withLetters,
  type Letters,
  type LetterSign,
  type LettersSeen,
} from '../runs';
import { letterDom, type Span } from './letterDom';

type Step = { readonly text: RichText; readonly at: Span };

export type LetterField = {
  readonly element: HTMLElement;
  text: () => RichText;
  /** How the chosen letters look. */
  seen: () => LettersSeen;
  /** Gives the chosen letters another look, or those that are typed next. `undefined` makes them as the rest is. */
  change: (letters: Letters | undefined) => void;
  toggle: (sign: LetterSign) => void;
  /** Takes the last typing back, or does it again. */
  step: (by: -1 | 1) => void;
  /** Shows the text, which is not in the field while that waits. */
  show: () => void;
  /** The keyboard comes to it, with all of the text chosen the first time. */
  focus: () => void;
  destroy: () => void;
};
type FieldOptions = {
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

/** What the menu for a text on phones and tablets asks for. */
const ASKED: Readonly<Record<string, LetterSign>> = {
  formatBold: 'bold',
  formatItalic: 'italic',
  formatUnderline: 'underline',
  formatStrikeThrough: 'strike',
};
/** Typing within so many milliseconds is one step to take back. */
const PAUSE = 800;

export function createLetterField({
  page,
  text: first,
  look,
  onInput,
  onChoose,
  isWaiting,
  onFirst,
}: FieldOptions): LetterField {
  const element = page.createElement('div');
  try {
    element.contentEditable = 'plaintext-only';
  } catch {
    // Older browsers put lines into elements of their own, which are read as lines too
    element.contentEditable = 'true';
  }
  const { write, read, chosen, choose: select } = letterDom(element, look);
  let now = first;
  let at: Span = [0, plain(first).length];
  /** For the letters that are typed next, and where those begin. */
  let next: Letters | undefined;
  let start: number | undefined;
  let isComposing = false;
  /** The first letter came while the field was waiting. */
  let isBegun = false;
  let typedAt = -Infinity;
  const past: Step[] = [];
  const undone: Step[] = [];

  const choose = (span: Span): void => {
    at = span;
    if (page.activeElement === element) select(span);
  };

  /** Another text by us, which the browser knows nothing of and cannot take back. */
  const put = (text: RichText, span: Span): void => {
    now = text;
    next = undefined;
    write(now);
    choose(span);
    onInput();
    onChoose();
  };
  const keep = (): void => {
    past.push({ text: now, at });
    undone.length = 0;
  };
  const insert = (added: string): void => {
    const [from, to] = chosen() ?? at;
    const text = spliced(now, [from, to], added);
    const end = from + added.length;
    const letters = next;
    keep();
    typedAt = -Infinity;
    put(letters === undefined ? text : withLetters(text, [from, end], letters, look), [end, end]);
  };
  /** Reads what the browser made of the field. */
  const typed = (): void => {
    const found = read();
    const [, caret] = chosen() ?? [0, plain(found).length];
    const from = Math.min(start ?? caret, caret);
    start = undefined;
    const kept = keptLook(now, found);
    const text = next === undefined ? kept : withLetters(kept, [from, caret], next, look);
    if (JSON.stringify(text) === JSON.stringify(now)) return;
    const time = performance.now();
    if (time - typedAt > PAUSE) keep();
    typedAt = time;
    if (JSON.stringify(text) !== JSON.stringify(found)) {
      put(text, [caret, caret]);
      return;
    }
    [now, next, at] = [text, undefined, [caret, caret]];
    onInput();
    onChoose();
  };

  const step = (by: -1 | 1): void => {
    const [from, to] = by === -1 ? [past, undone] : [undone, past];
    const found = from.pop();
    if (found === undefined) return;
    to.push({ text: now, at });
    typedAt = -Infinity;
    put(found.text, found.at);
  };
  /** Asks the page which letters are chosen now: it tells of a change only a moment later. */
  const ask = (): boolean => {
    if (isComposing || page.activeElement !== element) return false;
    const span = chosen();
    if (span === undefined || (span[0] === at[0] && span[1] === at[1])) return false;
    at = span;
    next = undefined;
    return true;
  };
  const seen = (): LettersSeen => Object.assign(lettersSeen(now, at, look), next);
  const change = (letters: Letters | undefined): void => {
    ask();
    if (at[0] === at[1]) {
      const { bold, italic, underline, strike, color, size } = look;
      next =
        letters === undefined
          ? { bold, italic, underline, strike, color, size }
          : { ...next, ...letters };
      onChoose();
      return;
    }
    keep();
    typedAt = -Infinity;
    put(withLetters(now, at, letters, look), at);
  };
  const toggle = (sign: LetterSign): void => {
    ask();
    change({ [sign]: !seen()[sign] });
  };

  const stop = new AbortController();
  const { signal } = stop;
  element.addEventListener(
    'beforeinput',
    (event) => {
      if (event.isComposing) return;
      if (isWaiting()) {
        // Everything else is a key of the drawing, and so is the space bar
        if (event.inputType !== 'insertText' || event.data === ' ') {
          event.preventDefault();
          return;
        }
        isBegun = true;
        onFirst();
      }
      const sign = ASKED[event.inputType];
      const isLine = event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak';
      const isStep = event.inputType === 'historyUndo' || event.inputType === 'historyRedo';
      if (sign !== undefined) toggle(sign);
      else if (isLine) insert('\n');
      else if (isStep) step(event.inputType === 'historyUndo' ? -1 : 1);
      else {
        start = chosen()?.[0];
        return;
      }
      event.preventDefault();
    },
    { signal },
  );
  element.addEventListener(
    'paste',
    (event) => {
      // It is for the drawing
      if (isWaiting()) return;
      event.preventDefault();
      const added = event.clipboardData?.getData('text/plain').replaceAll(/\r\n?/gu, '\n') ?? '';
      if (added !== '') insert(added);
    },
    { signal },
  );
  element.addEventListener(
    'compositionstart',
    () => {
      isComposing = true;
      start = chosen()?.[0];
      if (!isWaiting()) return;
      isBegun = true;
      onFirst();
    },
    { signal },
  );
  element.addEventListener(
    'compositionend',
    () => {
      isComposing = false;
      typed();
    },
    { signal },
  );
  element.addEventListener(
    'input',
    () => {
      // The input method still works on its letters, and would lose them if they were written anew
      if (isComposing) onInput();
      else typed();
    },
    { signal },
  );
  page.addEventListener(
    'selectionchange',
    () => {
      if (!isWaiting() && ask()) onChoose();
    },
    { signal },
  );
  if (!isWaiting()) write(now);

  return {
    element,
    text: () => (isComposing ? read() : now),
    seen,
    change,
    toggle,
    step,
    show() {
      if (page.activeElement !== element) element.focus({ preventScroll: true });
      // The first letter is in it already, and stands for all that was there
      if (!isBegun) write(now);
      if (!isBegun) choose(at);
    },
    focus() {
      element.focus({ preventScroll: true });
      choose(at);
    },
    destroy() {
      stop.abort();
      element.remove();
    },
  };
}
