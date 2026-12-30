/**
 * The pointer, the wheel and two fingers on a sheet that can be moved and zoomed. What a drag does to the things on
 * the sheet is not known here: `press` gets the first touch and may answer with a `Drag`, which then gets the rest.
 */
import { goingOn } from './edge';
import { between, distance, type ScreenPoint } from './geometry';
import { holdTrackpad } from './trackpad';
import { pushed, zoomedAt, type View } from './view';

export type Pressed = {
  /** The place on the screen, from the top left corner of the canvas. */
  readonly at: ScreenPoint;
  readonly target: EventTarget | null;
  readonly shift: boolean;
  /** Ctrl, or ⌘ on a Mac. */
  readonly mod: boolean;
  readonly alt: boolean;
  readonly touch: boolean;
  /** From 0 to 1, for a pen alone: others say nothing about it. */
  readonly pressure?: number | undefined;
};
export type Drag = {
  move: (to: Pressed) => void;
  /** Let go. `moved` is false when it was only a click. */
  end: (at: Pressed, moved: boolean) => void;
  /** Escape, a second finger, or the browser took the pointer: nothing may stay of the drag. */
  cancel: () => void;
  /** Its end is at the edge of the sight, so the sheet does not come along there. */
  isAtEdge?: boolean;
};

export type GestureOptions = {
  view: () => View;
  setView: (view: View) => void;
  /** What a press begins: a drag, or moving the sheet, which may still do something when it was only a tap. */
  press: (at: Pressed) => Drag | { pan: true; tap?: () => void } | undefined;
  hover: (at: Pressed) => void;
  /**
   * A finger, or a stylus, that stays where it came down. What the press had begun is taken back then, and the drag of
   * the answer goes on in its place.
   */
  hold?: (at: Pressed) => Drag | undefined;
  /** Whether the space bar is one for the sheet there. Left out, only at the element itself. */
  hears?: (target: EventTarget | null) => boolean;
  /** Something on the sheet that scrolls by itself. */
  leaves?: (target: EventTarget | null) => boolean;
};
export type Gestures = {
  /** Takes back the drag that is going on; `false` when there is none. */
  cancel: () => boolean;
  destroy: () => void;
};

/** The same drag, which tells when it begins and when it ends in any way. */
export function watched(drag: Drag, tell: (isHeld: boolean) => void): Drag {
  tell(true);
  return {
    ...drag,
    end(at, moved) {
      drag.end(at, moved);
      tell(false);
    },
    cancel() {
      drag.cancel();
      tell(false);
    },
  };
}

/** Less than this is a click by an unsteady hand; a finger is less steady than a mouse. */
const [STILL, STILL_TOUCH] = [3, 8];
/** So many milliseconds make a long press, about as long as phones take. */
const LONG = 500;

type Held = {
  drag: Drag;
  from: ScreenPoint;
  moved: boolean;
  pointer: number;
  kind: string;
  last?: Pressed;
};

export function holdGestures(element: HTMLElement, options: GestureOptions): Gestures {
  const { view, setView } = options;
  const fingers = new Map<number, ScreenPoint>();
  let held: Held | undefined;
  let pinch: { apart: number; at: ScreenPoint } | undefined;
  let isSpaceDown = false;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const page = element.ownerDocument;

  const placeOf = (event: Pick<MouseEvent, 'clientX' | 'clientY'>): ScreenPoint => {
    const box = element.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const pressedOf = (event: PointerEvent): Pressed => ({
    at: placeOf(event),
    target: event.target,
    shift: event.shiftKey,
    mod: event.ctrlKey || event.metaKey,
    alt: event.altKey,
    touch: event.pointerType === 'touch',
    pressure: event.pointerType === 'pen' ? event.pressure : undefined,
  });
  const panning = (from: ScreenPoint, tap?: () => void): Drag => {
    let last = from;
    element.dataset['panning'] = '';
    const stop = (): void => {
      delete element.dataset['panning'];
    };
    return {
      move({ at }) {
        setView(pushed(view(), { x: at.x - last.x, y: at.y - last.y }));
        last = at;
      },
      end(_, moved) {
        stop();
        if (!moved) tap?.();
      },
      cancel: stop,
    };
  };
  const edge = goingOn(element, {
    held: () => (held?.moved === true && held.drag.isAtEdge !== true ? held : undefined),
    push: (by) => setView(pushed(view(), by)),
  });
  const cancel = (): boolean => {
    if (held === undefined) return false;
    const { drag } = held;
    held = undefined;
    edge.stay();
    clearTimeout(waiting);
    drag.cancel();
    return true;
  };
  /** Waits whether the finger stays where it is. */
  const awaitHold = (pressed: Pressed, pointer: number, kind: string): void => {
    clearTimeout(waiting);
    if (options.hold === undefined || kind === 'mouse' || kind === '') return;
    waiting = setTimeout(() => {
      if (held?.pointer !== pointer || held.moved) return;
      cancel();
      const drag = options.hold?.(pressed);
      if (drag !== undefined) held = { drag, from: pressed.at, moved: false, pointer, kind };
    }, LONG);
  };
  const spread = (): { apart: number; at: ScreenPoint } | undefined => {
    const [a, b] = [...fingers.values()];
    return a === undefined || b === undefined
      ? undefined
      : { apart: distance(a, b), at: between(a, b) };
  };

  const down = (event: PointerEvent): void => {
    const pressed = pressedOf(event);
    const { pointerId: pointer, pointerType: kind } = event;
    // The hand that holds the stylus lies on the glass too, and may have come first
    if (pressed.touch && held?.kind === 'pen') return;
    if (kind === 'pen' && fingers.size > 0) {
      cancel();
      fingers.clear();
      pinch = undefined;
    }
    if (pressed.touch) {
      fingers.set(event.pointerId, pressed.at);
      if (fingers.size === 2) {
        cancel();
        pinch = spread();
        return;
      }
      if (fingers.size > 2) return;
    }
    if (held !== undefined || event.button > 1) return;
    const hand = event.button === 1 || isSpaceDown;
    const answer = hand ? ({ pan: true } as const) : options.press(pressed);
    if (event.button === 1) event.preventDefault();
    if (answer === undefined) return;
    const drag =
      'pan' in answer ? panning(pressed.at, 'tap' in answer ? answer.tap : undefined) : answer;
    held = { drag, from: pressed.at, moved: false, pointer, kind };
    element.setPointerCapture(pointer);
    if (!hand) awaitHold(pressed, pointer, kind);
  };
  const move = (event: PointerEvent): void => {
    const pressed = pressedOf(event);
    if (fingers.has(event.pointerId)) fingers.set(event.pointerId, pressed.at);
    else if (pressed.touch) return;
    if (pinch !== undefined) {
      const now = spread();
      if (now === undefined) return;
      const zoomed = zoomedAt(
        view(),
        pinch.at,
        (view().scale * now.apart) / Math.max(1, pinch.apart),
      );
      setView(pushed(zoomed, { x: now.at.x - pinch.at.x, y: now.at.y - pinch.at.y }));
      pinch = now;
      return;
    }
    if (held === undefined) {
      options.hover(pressed);
      return;
    }
    if (event.pointerId !== held.pointer) return;
    held.moved ||= distance(held.from, pressed.at) > (pressed.touch ? STILL_TOUCH : STILL);
    held.last = pressed;
    if (!held.moved) return;
    held.drag.move(pressed);
    edge.go();
  };
  const up = (event: PointerEvent): void => {
    fingers.delete(event.pointerId);
    // The finger that stays on the glass after a pinch does nothing until it is lifted
    if (fingers.size < 2) pinch = undefined;
    if (held === undefined || event.pointerId !== held.pointer) return;
    const { drag, moved } = held;
    held = undefined;
    edge.stay();
    clearTimeout(waiting);
    drag.end(pressedOf(event), moved);
  };
  const lost = (event: PointerEvent): void => {
    fingers.delete(event.pointerId);
    pinch = undefined;
    if (held?.pointer === event.pointerId) cancel();
  };
  const wheel = (event: WheelEvent): void => {
    if (options.leaves?.(event.target) === true) return;
    event.preventDefault();
    // A mouse says lines or pages where a trackpad says pixels
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const [x, y] = [event.deltaX * unit, event.deltaY * unit];
    if (event.ctrlKey || event.metaKey) {
      // One notch of a wheel is 100 and more; a pinch on a trackpad sends small steps
      const by = Math.exp(-Math.min(50, Math.max(-50, y)) / 100);
      setView(zoomedAt(view(), placeOf(event), view().scale * by));
    } else setView(pushed(view(), event.shiftKey && x === 0 ? { x: -y, y: 0 } : { x: -x, y: -y }));
  };
  const isForSheet = options.hears ?? ((target: EventTarget | null) => target === element);
  const key = (event: KeyboardEvent): void => {
    // An input method says another key, or none
    if ((event.key !== ' ' && event.code !== 'Space') || event.isComposing) return;
    // Let go anywhere, it is up
    if (event.type === 'keydown' && !isForSheet(event.target)) return;
    if (event.type === 'keyup' && !isSpaceDown) return;
    isSpaceDown = event.type === 'keydown';
    element.toggleAttribute('data-hand', isSpaceDown);
    event.preventDefault();
  };
  const blur = (event: FocusEvent): void => {
    if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
    isSpaceDown = false;
    delete element.dataset['hand'];
  };
  /** Shift, Ctrl and Alt say what a drag does, also while the pointer rests. */
  const modify = (event: KeyboardEvent): void => {
    const last = held?.last;
    if (held?.moved !== true || last === undefined) return;
    if (!['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) return;
    // Else Alt would go on to the menu of the browser
    event.preventDefault();
    const { shiftKey: shift, altKey: alt } = event;
    held.last = { ...last, shift, alt, mod: event.ctrlKey || event.metaKey };
    held.drag.move(held.last);
  };

  const stop = new AbortController();
  const { signal } = stop;
  element.addEventListener('pointerdown', down, { signal });
  element.addEventListener('pointermove', move, { signal });
  element.addEventListener('pointerup', up, { signal });
  element.addEventListener('pointercancel', lost, { signal });
  element.addEventListener('wheel', wheel, { signal, passive: false });
  element.addEventListener('keydown', key, { signal });
  element.addEventListener('keyup', key, { signal });
  element.addEventListener('blur', blur, { signal, capture: true });
  page.addEventListener('keydown', modify, { signal });
  page.addEventListener('keyup', modify, { signal });
  holdTrackpad(element, {
    leaves: (target) => options.leaves?.(target) === true,
    isTouched: () => fingers.size > 0,
    zoom: (by, at) => setView(zoomedAt(view(), placeOf(at), view().scale * by)),
    signal,
  });
  return {
    cancel,
    destroy() {
      cancel();
      stop.abort();
    },
  };
}
