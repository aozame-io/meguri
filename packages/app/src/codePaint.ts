/**
 * Colors the code that is typed. A field has one color, so its text is shown a second time over it, letter on letter,
 * and the browser marks the parts there (CSS Custom Highlight API): the page gets no element for them.
 */
import { HUES, MOST, movedAlong, type Colored } from './codeColors';

/** So quickly read that the next key need not wait, in milliseconds. */
const QUICK = 8;
const PAUSE = 200;
/** Lines above and below those that are seen, for the time until the next scroll is painted. */
const MORE = 40;
/** A line can grow long while it is changed. */
const MARKS = 2000;

export const canPaint = (): boolean =>
  typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && 'highlights' in CSS;

const unmark = (): void => {
  HUES.forEach((hue) => {
    CSS.highlights.delete(`code-${hue}`);
  });
};
export type Paint = {
  /** Shows this text, with colors a moment later at the latest. */
  readonly show: (text: string) => void;
  readonly stop: () => void;
};
/** `scroller` scrolls, and `copy` is the element in it for the text. */
export function paintCode(scroller: HTMLElement, copy: HTMLElement, language: string): Paint {
  const node = document.createTextNode('');
  copy.replaceChildren(node);
  let text = '';
  let starts: readonly number[] = [0];
  let colors: readonly Colored[] = [];
  let isQuick = true;
  let isOver = false;
  let read: ((text: string, language: string) => readonly Colored[]) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const paint = (): void => {
    const line = copy.offsetHeight / starts.length;
    const first = Math.floor(scroller.scrollTop / line) - MORE;
    const last = Math.ceil((scroller.scrollTop + scroller.clientHeight) / line) + MORE;
    const from = starts[Math.max(0, first)] ?? 0;
    const to = starts[last] ?? text.length;
    const seen = colors.filter((one) => one.to > from && one.from < to).slice(0, MARKS);
    HUES.forEach((hue) => {
      const ranges = seen
        .filter((one) => one.hue === hue)
        .map((one) => {
          const range = document.createRange();
          range.setStart(node, one.from);
          range.setEnd(node, one.to);
          return range;
        });
      CSS.highlights.set(`code-${hue}`, new Highlight(...ranges));
    });
  };
  const readAgain = (): void => {
    if (read === undefined) return;
    const start = performance.now();
    colors = text.length > MOST ? [] : read(text, language);
    isQuick = performance.now() - start < QUICK;
    paint();
  };
  const load = async (): Promise<void> => {
    try {
      const { readColors } = await import('./codeReader');
      if (isOver) return;
      read = readColors;
      readAgain();
    } catch {
      // Without a connection it stays in one color
    }
  };
  void load();
  scroller.addEventListener('scroll', paint, { passive: true });
  return {
    show(next) {
      if (next === text) return;
      colors = movedAlong(colors, text, next);
      text = next;
      starts = [0, ...[...next.matchAll(/\n/gu)].map(({ index }) => index + 1)];
      // The marks go first: each would be moved by itself
      unmark();
      // The last end of a line shows no line of its own in it, but does in a field
      node.data = `${next}\n`;
      clearTimeout(timer);
      if (isQuick && read !== undefined) readAgain();
      else {
        paint();
        timer = setTimeout(readAgain, PAUSE);
      }
    },
    stop() {
      isOver = true;
      clearTimeout(timer);
      scroller.removeEventListener('scroll', paint);
      unmark();
    },
  };
}
