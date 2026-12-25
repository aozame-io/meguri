/**
 * For a page whose window can draw (`host/`). The drawing is a small page of its own (`page/`): what is put into it is painted by
 * the window over the real page, and what happens there is told to `host`, the element that keeps the place for it.
 */
import { PageElement } from './page/elements';
import { Page } from './page/page';
import type { Asked, Held, Rule, Told } from './talk';

/** What the window gives to its page. */
type Bridge = { say: (words: string) => void; tell?: (told: Told) => void };
type LayerOptions = {
  rules: readonly Rule[];
  /** What lies over the drawing. It is seen in place of the drawing there, and takes the pointer itself. */
  over: (host: HTMLElement) => Iterable<Element>;
  /** How dark it is behind a dialog that is open; `0` without one. */
  veil: () => number;
};
/** Left, top, width, height, and how round the corners are. */
type Patch = readonly [number, number, number, number, number];
type Keys = Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>;

const isBridge = (one: unknown): one is Bridge =>
  typeof one === 'object' && one !== null && 'say' in one;
function bridge(): Bridge | undefined {
  const one: unknown = Reflect.get(globalThis, 'drawingLayer');
  return isBridge(one) ? one : undefined;
}
/** Whether the page is in a window that draws. In any other, and in a browser, it draws itself. */
export const canDraw = (): boolean => bridge() !== undefined;

/** An element of the small page counts as one of this page, where a program asks. */
function countAsElements(): void {
  Object.defineProperty(Element, Symbol.hasInstance, {
    configurable: true,
    value(this: unknown, one: unknown) {
      const isReal: unknown = Reflect.apply(Function.prototype[Symbol.hasInstance], this, [one]);
      return isReal === true || (this === Element && one instanceof PageElement);
    },
  });
}

const real = (value: string): number => Number.parseFloat(value) || 0;
const patchOf = (element: Element): Patch => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const look = getComputedStyle(element);
  // The line around a field that is typed in lies outside of its box
  const out =
    look.outlineStyle === 'none'
      ? 0
      : Math.max(0, real(look.outlineWidth) + real(look.outlineOffset));
  const round = real(look.borderRadius);
  return [left - out, top - out, width + 2 * out, height + 2 * out, round === 0 ? 0 : round + out];
};
const touches = ([x, y, wide, high]: Patch, { left, top, right, bottom }: DOMRect): boolean =>
  wide > 0 && high > 0 && x < right && y < bottom && x + wide > left && y + high > top;

/** After any of these something may lie elsewhere. */
const STIRS = ['pointerdown', 'keydown', 'input', 'scroll', 'resize', 'toggle', 'transitionrun'];
/** How long the page is looked at after the last of them, in milliseconds. */
const LONG = 300;
/**
 * Looks at each frame of the page while something changes there: a menu that opens, a panel that is closed. In a page that is still there
 * is nothing to do.
 */
function watch(host: HTMLElement, look: () => void): void {
  let end = 0;
  let isLooking = false;
  const frame = (): void => {
    look();
    isLooking = performance.now() < end || document.getAnimations().length > 0;
    if (isLooking) requestAnimationFrame(frame);
  };
  const wake = (): void => {
    end = performance.now() + LONG;
    if (isLooking) return;
    isLooking = true;
    requestAnimationFrame(frame);
  };
  STIRS.forEach((name) => {
    addEventListener(name, wake, { capture: true, passive: true });
  });
  new ResizeObserver(wake).observe(host);
  new MutationObserver(wake).observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  wake();
}

/** Says the classes and the data of the host again for `place`: the look goes by them. */
function follow(host: HTMLElement, place: PageElement): void {
  let copied: string[] = [];
  const copy = (): void => {
    const all = [...host.attributes].filter(
      ({ name }) => name === 'class' || name.startsWith('data-'),
    );
    all.forEach(({ name, value }) => {
      place.setAttribute(name, value);
    });
    copied.forEach((name) => {
      if (!host.hasAttribute(name)) place.removeAttribute(name);
    });
    copied = all.map(({ name }) => name);
  };
  copy();
  new MutationObserver(copy).observe(host, { attributes: true });
}

const KINDS: Readonly<Record<string, string>> = {
  pointerdown: 'down',
  pointermove: 'move',
  pointerup: 'up',
  wheel: 'wheel',
};
/**
 * Where something of the page lies over the drawing and lets the pointer through, the page gets it in place of the drawing. Only the
 * drawing knows what is painted there, so it is told, and tells of it as of any other.
 */
function passOn(host: HTMLElement, say: (asked: Asked) => void): void {
  const pass = (event: Event): void => {
    if (!(event instanceof MouseEvent) || !event.isTrusted || event.target !== host) return;
    event.stopImmediatePropagation();
    if (event.type === 'contextmenu' || event.type === 'wheel') event.preventDefault();
    const kind = KINDS[event.type];
    if (kind === undefined) return;
    if (event instanceof PointerEvent && kind === 'down')
      Element.prototype.setPointerCapture.call(host, event.pointerId);
    const { left, top } = host.getBoundingClientRect();
    const [dx, dy] = event instanceof WheelEvent ? [event.deltaX, event.deltaY] : [0, 0];
    const { shiftKey: shift, ctrlKey: ctrl, metaKey: meta, altKey: alt } = event;
    const at = [event.clientX - left, event.clientY - top, dx, dy] as const;
    say(['pointer', kind, Math.max(0, event.button), at, { shift, ctrl, meta, alt }]);
  };
  [...Object.keys(KINDS), 'dblclick', 'contextmenu'].forEach((name) => {
    host.addEventListener(name, pass, { capture: true, passive: false });
  });
  // The drawing tells of the pointer until it is let go, wherever it is
  host.setPointerCapture = () => undefined;
}

const keysOf = ({ shift, ctrl, meta, alt }: Held): Keys => ({
  shiftKey: shift,
  ctrlKey: ctrl,
  metaKey: meta,
  altKey: alt,
});
/** What a browser would have told of the same. */
function* eventsOf(told: Exclude<Told, { type: 'leave' }>, { left, top }: DOMRect) {
  const about = {
    ...keysOf(told),
    clientX: told.x + left,
    clientY: told.y + top,
    bubbles: true,
    cancelable: true,
  };
  if (told.type === 'wheel') {
    yield new WheelEvent('wheel', { ...about, deltaX: told.dx, deltaY: told.dy });
    return;
  }
  const { type, button, clicks } = told;
  const pointer = { ...about, button, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  yield new PointerEvent(`pointer${type}`, pointer);
  if (type !== 'up') return;
  if (button === 0 && clicks === 2) yield new MouseEvent('dblclick', about);
  if (button === 2) yield new PointerEvent('contextmenu', pointer);
}
/** A real press beside a menu would close it. Those that are told of are not real to the browser. */
function closeMenus(): void {
  document.querySelectorAll<HTMLElement>('[popover]:popover-open').forEach((menu) => {
    if (menu.popover === 'auto') menu.hidePopover();
  });
}

/** Lets the window draw what is put into the element that this gives, in the place of `host`. */
export function drawOver(host: HTMLElement, { rules, over, veil }: LayerOptions): PageElement {
  const window = bridge();
  if (window === undefined) throw new Error('this window cannot draw');
  countAsElements();
  let asked: Asked[] = [['begin']];
  let isWaiting = false;
  /** Twice: what belongs to the frame that is being drawn is said with it. */
  const soon = (): void => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() =>
      queueMicrotask(() => {
        isWaiting = false;
        lay();
        const all = [...asked, ...page.words()];
        asked = [];
        if (all.length > 0) window.say(JSON.stringify(all));
      }),
    );
  };
  const say = (...words: Asked[]): void => {
    asked.push(...words);
    soon();
  };
  const page = new Page(soon);
  const place = page.createElement('div');

  let said = { at: '', over: '', veil: 0 };
  const lay = (): void => {
    const box = host.getBoundingClientRect();
    const at = [box.left, box.top, box.width, box.height];
    const patches = [...over(host)].map(patchOf).filter((patch) => touches(patch, box));
    const now = { at: JSON.stringify(at), over: JSON.stringify(patches), veil: veil() };
    if (now.at !== said.at) asked.push(['place', at]);
    if (now.over !== said.over) asked.push(['over', patches]);
    if (now.veil !== said.veil) asked.push(['veil', now.veil]);
    said = now;
  };
  watch(host, () => {
    lay();
    if (asked.length > 0) soon();
  });

  const theme = matchMedia('(prefers-color-scheme: dark)');
  theme.addEventListener('change', () => say(['dark', theme.matches]));
  say(['dark', theme.matches], ['rules', rules], ['root', place.number]);
  follow(host, place);
  passOn(host, say);

  const act = (told: Told): void => {
    if (told.type === 'leave') {
      host.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
      return;
    }
    // Behind a dialog nothing can be pressed
    if (veil() > 0) return;
    if (told.type === 'down') closeMenus();
    // Only the host knows the elements of the small page. Everybody else sees the host
    const drawn = page.numbered(told.on) ?? host;
    eventsOf(told, host.getBoundingClientRect()).forEach((event) => {
      Object.defineProperty(event, 'target', {
        get: () => (event.currentTarget === host ? drawn : host),
      });
      host.dispatchEvent(event);
    });
  };
  window.tell = (told) => {
    act(told);
    say(['done']);
  };
  return place;
}
