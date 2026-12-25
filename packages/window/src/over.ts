/**
 * For a page of the browser over which the window draws a part itself. The part is a small page of its own (`page/`): what
 * is put into it is seen in the window, and what happens there is told to `host`, the element that keeps the place for it.
 */
import { PageElement } from './page/elements';
import { Page } from './page/page';
import type { Asked, Held, Rule, Told } from './talk';

/** Left, top, width, height, and how round the corners are. */
export type Patch = readonly [number, number, number, number, number];
export type DrawnOptions = {
  rules: readonly Rule[];
  /** What lies over the drawing. It is seen in place of the drawing there, and takes the pointer itself. */
  over: (host: HTMLElement) => Iterable<Element>;
  /** How dark it is behind a dialog that is open; `0` without one. */
  veil: () => number;
};

const heard = new Set<(told: Told) => void>();
/** Hears what the window tells of besides the pointer. */
export function onTold(hear: (told: Told) => void): () => void {
  heard.add(hear);
  return () => void heard.delete(hear);
}
export function askWindow(...asked: Asked[]): void {
  const bridge: unknown = Reflect.get(globalThis, 'ipc');
  if (typeof bridge !== 'object' || bridge === null || !('postMessage' in bridge)) return;
  const { postMessage: send } = bridge;
  if (typeof send === 'function') Reflect.apply(send, bridge, [JSON.stringify(asked)]);
}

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

const patchOf = (element: Element): Patch => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left, top, width, height, Number.parseFloat(getComputedStyle(element).borderRadius) || 0];
};

export function drawInWindow(host: HTMLElement, { rules, over, veil }: DrawnOptions): Page {
  countAsElements();
  let asked: Asked[] = [];
  let isWaiting = false;
  const flush = (): void => {
    isWaiting = false;
    lay();
    const all = [...asked, ...page.words()];
    asked = [];
    if (all.length > 0) askWindow(...all);
  };
  /** Twice: what belongs to the frame that is being drawn is said with it. */
  const soon = (): void => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() => queueMicrotask(flush));
  };
  const page = new Page({
    widthOf: () => 0,
    visit: (address) => askWindow(['visit', address]),
    onChange: soon,
  });
  const place = page.createElement('div');
  page.body.append(place);
  asked.push(['rules', rules], ['root', place.number]);

  let said = { place: '', over: '', veil: 0 };
  const lay = (): void => {
    const { left, top, width, height } = host.getBoundingClientRect();
    const [at, dark] = [[left, top, width, height] as const, veil()];
    const patches = [...over(host)]
      .map(patchOf)
      .filter(
        ([x, y, wide, high]) =>
          wide > 0 &&
          high > 0 &&
          x < left + width &&
          y < top + height &&
          x + wide > left &&
          y + high > top,
      );
    const now = { place: JSON.stringify(at), over: JSON.stringify(patches), veil: dark };
    if (now.place !== said.place) asked.push(['place', at]);
    if (now.over !== said.over) asked.push(['over', patches]);
    if (now.veil !== said.veil) asked.push(['veil', dark]);
    said = now;
  };
  // A menu that opens, a panel that is closed: every frame of the page is looked at, and only a change is said
  const look = (): void => {
    lay();
    if (asked.length > 0) soon();
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);

  // The look goes by the classes and the data of the host
  const copy = (): void => {
    for (const { name, value } of host.attributes)
      if (name === 'class' || name.startsWith('data-')) place.setAttribute(name, value);
    for (const name of copied) if (!host.hasAttribute(name)) place.removeAttribute(name);
    copied = [...host.attributes].map(({ name }) => name);
  };
  let copied: string[] = [];
  copy();
  new MutationObserver(copy).observe(host, { attributes: true });
  // The window tells of the pointer until it is let go, wherever it is
  host.setPointerCapture = () => undefined;

  // Where something of the page lies over the drawing and lets the pointer through, the page gets it in place of the
  // window. Only the window knows what is drawn there, so it is told, and tells of it as of any other
  const pass = (event: MouseEvent): void => {
    if (!event.isTrusted || event.target !== host) return;
    event.stopImmediatePropagation();
    if (event.type === 'contextmenu' || event.type === 'wheel') event.preventDefault();
    const kind = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', wheel: 'wheel' }[
      event.type
    ];
    if (kind === undefined) return;
    if (event instanceof PointerEvent && kind === 'down')
      Element.prototype.setPointerCapture.call(host, event.pointerId);
    const { left, top } = host.getBoundingClientRect();
    const [dx, dy] = event instanceof WheelEvent ? [event.deltaX, event.deltaY] : [0, 0];
    const { shiftKey: shift, ctrlKey: ctrl, metaKey: meta, altKey: alt } = event;
    const at = [event.clientX - left, event.clientY - top, dx, dy] as const;
    asked.push(['pointer', kind, Math.max(0, event.button), at, { shift, ctrl, meta, alt }]);
    soon();
  };
  const listen = (event: Event): void => {
    if (event instanceof MouseEvent) pass(event);
  };
  for (const name of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'wheel',
    'dblclick',
    'contextmenu',
  ])
    host.addEventListener(name, listen, {
      capture: true,
      passive: false,
    });

  // The page has the keyboard, so the window does not know which keys are held
  let keys = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
  const hold = ({ shiftKey, ctrlKey, metaKey, altKey }: KeyboardEvent): void => {
    keys = { shiftKey, ctrlKey, metaKey, altKey };
  };
  addEventListener('keydown', hold, true);
  addEventListener('keyup', hold, true);
  addEventListener('blur', () => {
    keys = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
  });
  const heldIn = ({ shift, ctrl, meta, alt }: Held) => ({
    shiftKey: shift || keys.shiftKey,
    ctrlKey: ctrl || keys.ctrlKey,
    metaKey: meta || keys.metaKey,
    altKey: alt || keys.altKey,
  });
  const send = (event: MouseEvent, on: number): void => {
    // Only the host knows the elements of the small page. Everybody else sees the host
    const drawn = page.numbered(on) ?? host;
    Object.defineProperty(event, 'target', {
      get: () => (event.currentTarget === host ? drawn : host),
    });
    host.dispatchEvent(event);
  };
  const tell = (told: Told): void => {
    // Behind a dialog nothing can be pressed
    const isAway = veil() > 0 && ['down', 'move', 'up', 'wheel'].includes(told.type);
    if (!isAway) act(told);
    asked.push(['done']);
    soon();
  };
  const act = (told: Told): void => {
    switch (told.type) {
      case 'down':
      case 'move':
      case 'up': {
        const { left, top } = host.getBoundingClientRect();
        const about = {
          ...heldIn(told),
          clientX: told.x + left,
          clientY: told.y + top,
          button: told.button,
          bubbles: true,
          cancelable: true,
        };
        if (told.type === 'down')
          // A real press beside it would close these. This one is not real to the browser
          for (const menu of document.querySelectorAll<HTMLElement>('[popover]:popover-open'))
            if (menu.popover === 'auto') menu.hidePopover();
        send(
          new PointerEvent(`pointer${told.type}`, { ...about, pointerId: 1, pointerType: 'mouse' }),
          told.on,
        );
        if (told.type === 'up' && told.button === 0 && told.clicks === 2)
          send(new MouseEvent('dblclick', about), told.on);
        if (told.type === 'up' && told.button === 2)
          send(new PointerEvent('contextmenu', { ...about, pointerType: 'mouse' }), told.on);
        break;
      }
      case 'wheel': {
        const { left, top } = host.getBoundingClientRect();
        send(
          new WheelEvent('wheel', {
            ...heldIn(told),
            clientX: told.x + left,
            clientY: told.y + top,
            deltaX: told.dx,
            deltaY: told.dy,
            bubbles: true,
            cancelable: true,
          }),
          told.on,
        );
        break;
      }
      case 'size':
      case 'key':
      case 'keyup':
      case 'blur':
      case 'leave':
      case 'close':
      case 'open':
      case 'chosen':
      case 'answer':
      case 'paste':
      case 'saved': {
        for (const hear of heard) hear(told);
        break;
      }
      default: {
        told satisfies never;
      }
    }
  };
  Object.assign(globalThis, { tell });
  return page;
}
