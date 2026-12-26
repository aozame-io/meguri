/** Dragging something from the list of shapes onto the page: with a mouse at once, with a finger after a moment. */
import type { Stage, Stamp } from '@meguri-dev/core';

import type { OnAdded, PressEvent } from './events';

/** Beside every drawing: takes what was dragged away again. */
const NOWHERE = { clientX: -1e6, clientY: -1e6 };
/** Less than this is no drag; a finger is less steady than a mouse. */
const [STILL, STILL_TOUCH] = [4, 8];
/** So many milliseconds a finger stays on something to lift it. Before that it scrolls the list. */
const LONG = 400;

/** A finger holds something of the list, or did until a moment ago. */
let isHeld = false;

/** While it is dragged, the browser does nothing of its own with the finger. */
const keep = (event: Event): void => {
  if (isHeld && event.cancelable) event.preventDefault();
};

/**
 * Keeps the browser from scrolling the list, and from a click at the end, while a finger drags something out of it. It has
 * to listen before the finger comes down: Safari does not ask those who come later.
 */
export function holdList(list: HTMLElement): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  list.addEventListener('touchmove', keep, { signal, passive: false });
  list.addEventListener(
    'touchend',
    (event) => {
      keep(event);
      isHeld = false;
    },
    { signal, passive: false },
  );
  return () => stop.abort();
}

type Dragged = { stage: () => Stage | undefined; what: Stamp; onAdded: OnAdded };

/** Follows the pointer from a press in the list. The list makes way where it lies over the drawing. */
export function dragIn(press: PressEvent, { stage, what, onAdded }: Dragged): void {
  const { button, pointerId, pointerType, currentTarget } = press;
  if (button !== 0) return;
  // A stylus scrolls the list as a finger does
  const isHand = pointerType === 'touch' || pointerType === 'pen';
  const line = currentTarget instanceof HTMLElement ? currentTarget : undefined;
  const list = line?.closest('aside') ?? undefined;
  const stop = new AbortController();
  const { signal } = stop;
  let isDragging = false;
  let hasMoved = false;
  isHeld = false;

  const begin = (): void => {
    isDragging = true;
    line?.toggleAttribute('data-lifted', true);
    list?.toggleAttribute('data-dragging', true);
  };
  const waiting = isHand
    ? setTimeout(() => {
        isHeld = true;
        begin();
        stage()?.place(what, press, false);
      }, LONG)
    : undefined;
  const end = (at: PointerEvent, drops: boolean): void => {
    clearTimeout(waiting);
    stop.abort();
    if (!isDragging) return;
    delete line?.dataset['lifted'];
    delete list?.dataset['dragging'];
    const lands = drops && hasMoved && stage()?.place(what, at, false) === true;
    // First, as it takes the focus: a text that is put there is written at once
    if (lands) onAdded();
    stage()?.place(what, lands ? at : NOWHERE, lands);
  };
  const follow = (name: 'pointermove' | 'pointerup' | 'pointercancel', tell: typeof move): void =>
    document.addEventListener(
      name,
      (at) => {
        if (at.pointerId === pointerId) tell(at);
      },
      { signal },
    );
  const move = (at: PointerEvent): void => {
    const way = Math.hypot(at.clientX - press.clientX, at.clientY - press.clientY);
    hasMoved ||= way > (isHand ? STILL_TOUCH : STILL);
    if (!hasMoved) return;
    if (!isDragging) {
      if (isHand) {
        end(at, false);
        return;
      }
      begin();
    }
    stage()?.place(what, at, false);
  };
  follow('pointermove', move);
  follow('pointerup', (at) => end(at, true));
  follow('pointercancel', (at) => end(at, false));
  // Some browsers have a menu for a long press on a picture, and take the finger away for it
  if (isHand)
    document.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
}
