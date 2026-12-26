/**
 * The keyboard on the glass, and the one that is not: a tablet may have either. What is written stays in sight over the
 * first, and with the second the letters of an input method may begin on what is chosen (waiting.ts).
 */
import type { Editor } from './editor';
import { WAITING } from './waiting';

type Watched = {
  editor: Editor;
  /** What takes the keys itself, such as the field for a text. */
  isOwn: (target: EventTarget | null) => boolean;
  onChange: () => void;
  signal: AbortSignal;
};

/** Room around the field, in pixels. */
const GAP = 12;
/** The sight is lower by so much when the keyboard on the glass comes. A bar of the browser takes less. */
const KEYBOARD = 120;

/** How far the drawing has to move for the field to be in what is seen of it; `0` when it is there. */
export function pushFor(
  field: Pick<DOMRect, 'top' | 'bottom'>,
  seen: Pick<DOMRect, 'top' | 'bottom'>,
): number {
  if (field.top < seen.top + GAP) return seen.top + GAP - field.top;
  // The first line comes before the last one
  return field.bottom > seen.bottom - GAP
    ? Math.max(seen.bottom - GAP - field.bottom, seen.top + GAP - field.top)
    : 0;
}

/** Answers whether there are real keys, as far as was seen until now. */
export function watchKeyboards(
  host: HTMLElement,
  { editor, isOwn, onChange, signal }: Watched,
): () => boolean {
  const { visualViewport } = host.ownerDocument.defaultView ?? {};
  let hasKeys = false;
  let high = visualViewport?.height ?? 0;

  const keepInSight = (): void => {
    const field = host.querySelector('.meguri-field');
    const { typing, view } = editor.state();
    if (typing === undefined || field === null) return;
    const whole = host.getBoundingClientRect();
    const top = visualViewport?.offsetTop ?? 0;
    const seen = {
      top: Math.max(whole.top, top),
      bottom: Math.min(whole.bottom, top + (visualViewport?.height ?? Infinity)),
    };
    const by = pushFor(field.getBoundingClientRect(), seen);
    if (Math.abs(by) >= 1) editor.set({ view: { ...view, y: view.y - by / view.scale } });
  };
  const resized = (): void => {
    const now = visualViewport?.height ?? 0;
    // The keyboard came though nobody writes: the real one was taken away
    const isWaiting = host.ownerDocument.activeElement?.classList.contains(WAITING) === true;
    if (hasKeys && isWaiting && high - now > KEYBOARD) {
      hasKeys = false;
      onChange();
    }
    high = now;
    keepInSight();
  };
  visualViewport?.addEventListener('resize', resized, { signal });
  host.addEventListener('input', keepInSight, { signal });
  host.addEventListener(
    'keydown',
    ({ target }) => {
      // On the glass there are no keys for the drawing, so these are real ones
      if (hasKeys || isOwn(target)) return;
      hasKeys = true;
      onChange();
    },
    { signal },
  );
  const sizes = new ResizeObserver(keepInSight);
  sizes.observe(host);
  signal.addEventListener('abort', () => sizes.disconnect());
  return () => hasKeys;
}
