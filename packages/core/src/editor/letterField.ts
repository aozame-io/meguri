/**
 * The field a text is typed in, with each letter as it looks. The browser does the typing, with its input methods and
 * its dictation, and what stands in the field then is read back. Only other letters are written into it by us.
 */
import {
  carriedLooks,
  deeper,
  hasLineLooks,
  isInList,
  saysLine,
  kindOf,
  lineLooks,
  listBegun,
  listed,
  splicedLooks,
  withLineLooks,
  type LineLook,
} from '../lists';
import { plain, type RichText } from '../model';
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
import type { FieldOptions, LetterField } from './letterFieldTypes';
import { ASKED, onPaste, shiftIn } from './letterInput';
import { endedList, goneOn, looksChosen, relined, unlisted, type Written } from './listing';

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
  /** What the lines are, also while there is no letter to say so. */
  let looks: readonly LineLook[] = lineLooks(first);
  let at: Span = [0, plain(first).length];
  /** For the letters that are typed next, and where those begin. */
  let next: Letters | undefined;
  let start: number | undefined;
  let isComposing = false;
  const stop = new AbortController();
  const { signal } = stop;
  const isShifted = shiftIn(element, signal);
  /** The first letter came while the field was waiting. */
  let isBegun = false;
  let typedAt = -Infinity;
  const past: Written[] = [];
  const undone: Written[] = [];

  const choose = (span: Span): void => {
    at = span;
    if (page.activeElement === element) select(span);
  };

  /** Another text by us, which the browser knows nothing of and cannot take back. */
  const put = (text: RichText, span: Span, lines = looks): void => {
    looks = lines;
    now = lines.some(saysLine) || hasLineLooks(text) ? withLineLooks(text, lines) : text;
    next = undefined;
    write(now, looks);
    choose(span);
    onInput();
    onChoose();
  };
  const keep = (): void => {
    past.push({ text: now, looks, at });
    undone.length = 0;
  };
  const insert = (added: string): void => {
    const [from, to] = chosen() ?? at;
    const text = spliced(now, [from, to], added);
    const end = from + added.length;
    const letters = next;
    keep();
    typedAt = -Infinity;
    put(
      letters === undefined ? text : withLetters(text, [from, end], letters, look),
      [end, end],
      splicedLooks(looks, plain(now), [from, to], added),
    );
  };
  /** The same text, with other lines. */
  const reline = (lines: readonly LineLook[]): void => {
    keep();
    typedAt = -Infinity;
    put(now, at, lines);
  };
  const written = (): Written => ({ text: now, looks, at: chosen() ?? at });
  const unlist = (): boolean => {
    const lines = unlisted(written());
    if (lines !== undefined) reline(lines);
    return lines !== undefined;
  };
  const breakLine = (): void => {
    const lines = isShifted() ? undefined : endedList(written());
    if (lines !== undefined) {
      reline(lines);
      return;
    }
    const isSoft = isShifted() && looksChosen(written()).some(isInList);
    insert('\n');
    if (isSoft) put(now, at, goneOn(written()));
  };
  /** Reads what the browser made of the field. */
  const typed = (): void => {
    const found = read();
    const [, caret] = chosen() ?? [0, plain(found).length];
    const from = Math.min(start ?? caret, caret);
    start = undefined;
    const kept = keptLook(now, found);
    const lettered = next === undefined ? kept : withLetters(kept, [from, caret], next, look);
    const lines = carriedLooks(looks, plain(now), plain(found));
    const text = lines.some(saysLine) ? withLineLooks(lettered, lines) : lettered;
    if (JSON.stringify(text) === JSON.stringify(now)) return;
    const time = performance.now();
    if (time - typedAt > PAUSE) keep();
    typedAt = time;
    const isLonger = plain(found).length === plain(now).length + 1;
    const begun = isLonger ? listBegun(plain(found), lines, caret) : undefined;
    if (begun !== undefined) {
      // One step back, and it is what was typed again
      [now, looks, at] = [text, lines, [caret, caret]];
      keep();
      typedAt = -Infinity;
      put(spliced(text, [begun.at, caret], ''), [begun.at, begun.at], begun.looks);
      return;
    }
    if (JSON.stringify(text) !== JSON.stringify(found)) {
      put(text, [caret, caret], lines);
      return;
    }
    [now, looks, next, at] = [text, lines, undefined, [caret, caret]];
    onInput();
    onChoose();
  };

  const step = (by: -1 | 1): void => {
    const [from, to] = by === -1 ? [past, undone] : [undone, past];
    const found = from.pop();
    if (found === undefined) return;
    to.push({ text: now, looks, at });
    typedAt = -Infinity;
    put(found.text, found.at, found.looks);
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
  const seen = (): LettersSeen => ({
    ...Object.assign(lettersSeen(now, at, look), next),
    list: kindOf(looksChosen(written())),
  });
  const change = (letters: Letters | undefined): void => {
    ask();
    if (letters !== undefined && 'list' in letters) {
      reline(relined(written(), (one) => listed(one, letters.list)));
      return;
    }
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

  element.addEventListener(
    'beforeinput',
    (event) => {
      if (event.isComposing) return;
      if (isWaiting()) {
        // Everything else is a key of the drawing, and so is the space bar
        if (event.inputType !== 'insertText' || event.data?.trim() === '') {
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
      else if (isLine) breakLine();
      else if (event.inputType === 'deleteContentBackward' && unlist()) next = undefined;
      else if (isStep) step(event.inputType === 'historyUndo' ? -1 : 1);
      else {
        start = chosen()?.[0];
        return;
      }
      event.preventDefault();
    },
    { signal },
  );
  onPaste(element, (added) => insert(added), isWaiting, signal);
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
  if (!isWaiting()) write(now, looks);

  return {
    element,
    text: () => (isComposing ? read() : now),
    seen,
    change,
    toggle,
    unlist,
    indent(by) {
      ask();
      if (!looksChosen(written()).some(isInList)) return false;
      reline(relined(written(), (one) => deeper(one, by)));
      return true;
    },
    step,
    show() {
      if (page.activeElement !== element) element.focus({ preventScroll: true });
      // The first letter is in it already, and stands for all that was there
      if (!isBegun) write(now, looks);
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
