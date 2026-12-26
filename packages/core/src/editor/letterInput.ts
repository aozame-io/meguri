/** What the field a text is typed in hears of the keyboard and the clipboard. */
import type { LetterSign } from '../runs';

/** What the menu for a text on phones and tablets asks for. */
export const ASKED: Readonly<Record<string, LetterSign>> = {
  formatBold: 'bold',
  formatItalic: 'italic',
  formatUnderline: 'underline',
  formatStrikeThrough: 'strike',
};

/** Whether Shift is held. Browsers do not agree on what Shift and Enter ask for in a field without HTML. */
export function shiftIn(element: HTMLElement, signal: AbortSignal): () => boolean {
  let isShifted = false;
  element.addEventListener(
    'keydown',
    ({ shiftKey }) => {
      isShifted = shiftKey;
    },
    { signal },
  );
  return () => isShifted;
}

/** Text without its look comes in. While the field only waits, it is for the drawing. */
export function onPaste(
  element: HTMLElement,
  insert: (added: string) => void,
  isWaiting: () => boolean,
  signal: AbortSignal,
): void {
  element.addEventListener(
    'paste',
    (event) => {
      if (isWaiting()) return;
      event.preventDefault();
      const added = event.clipboardData?.getData('text/plain').replaceAll(/\r\n?/gu, '\n') ?? '';
      if (added !== '') insert(added);
    },
    { signal },
  );
}
