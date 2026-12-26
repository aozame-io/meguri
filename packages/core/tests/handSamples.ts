/** A pointer for the tests of trying the screens. No browser is there that lays anything out, so the places are read from what was set. */
import { spyOn } from 'bun:test';

import { flush } from '../../../tests/dom';
import type { Box } from '../src/canvas/geometry';
import { all, one } from './playSamples';

const numbersIn = (text: string): number[] => (text.match(/-?[\d.]+/gu) ?? []).map(Number);

/** Where a screen, or a place on one, is seen. */
function seenBox(element: Element): Box {
  if (!(element instanceof HTMLElement)) return { x: 0, y: 0, width: 0, height: 0 };
  const { transform, translate, width, height } = element.style;
  const [x = 0, y = 0] = numbersIn(translate === '' ? transform : translate);
  const own = {
    x,
    y,
    width: Number.parseFloat(width) || 0,
    height: Number.parseFloat(height) || 0,
  };
  const around = element.parentElement?.closest('.meguri-play');
  if (!(around instanceof HTMLElement)) return own;
  const outer = seenBox(around);
  return { ...own, x: outer.x + own.x, y: outer.y + own.y };
}
/** Gives every element its place, until what it gives back is called. */
export function withPlaces(): () => void {
  const rect = spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function placed(
    this: Element,
  ): DOMRect {
    const { x, y, width, height } = seenBox(this);
    return new DOMRect(x, y, width, height);
  });
  return () => {
    rect.mockRestore();
  };
}
/** A page of the size of one screen to try them on. */
export function hostOf(width = 200, height = 400): HTMLElement {
  const host = document.createElement('div');
  Object.defineProperties(host, { clientWidth: { value: width }, clientHeight: { value: height } });
  document.body.append(host);
  return host;
}

type Hand = { readonly pointerType?: string; readonly button?: number };
const send = (name: string, [x, y]: readonly [number, number], hand: Hand = {}): void => {
  const event = new PointerEvent(name, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    ...hand,
  });
  (all('.meguri-play').at(-1) ?? document.body).dispatchEvent(event);
};
export const move = (x: number, y: number, hand?: Hand): void => {
  send('pointermove', [x, y], hand);
};
export const down = (x: number, y: number, hand?: Hand): void => {
  send('pointerdown', [x, y], hand);
};
export const up = (x: number, y: number, hand?: Hand): void => {
  send('pointerup', [x, y], hand);
};
export const cancel = (): void => {
  send('pointercancel', [0, 0]);
};
export const key = (name: string, more: KeyboardEventInit = {}, on: Element = document.body) => {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: name,
    ...more,
  });
  on.dispatchEvent(event);
  return event;
};
/** `detail` 0 is a click from the keys. */
export const click = (selector: string, detail = 1, more: PointerEventInit = {}): void => {
  one(selector).dispatchEvent(
    new PointerEvent('click', { bubbles: true, cancelable: true, detail, ...more }),
  );
};
export const still = (): Promise<void> => flush(60);
