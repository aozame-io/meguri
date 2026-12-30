/** What begins something on a screen beside a press: the pointer that comes, goes, holds or drags, a key, and time. */
import type { ThingId } from '../brands';
import { distance, holds, type Point } from '../canvas/geometry';
import { pressOf } from '../trigger';
import { watchFilms } from './directing';
import type { Doing } from './doings';
import { isOfPad, watchPads } from './pads';

/** The screen in front, and what can be done on it. */
type Front = {
  readonly doings: readonly Doing[];
  /** What is seen of the shape that it begins at. */
  readonly elementOf: (id: ThingId) => Element | undefined;
};
/** What ends it when it lasts only as long as the pointer is there. */
export type Lasting = {
  readonly end: () => void;
  /** What came by it. The pointer may go on into that, as into a menu. */
  readonly element: Element | undefined;
};
type CueTools = {
  readonly front: () => Front | undefined;
  readonly run: (doing: Doing) => Lasting | undefined;
  /** Whether a screen is on its way: things pass under the pointer then, and nobody means them. */
  readonly isMoving: () => boolean;
};
type Hand = Exclude<NonNullable<Doing['trigger']>['on'], 'key' | 'wait' | 'moment' | 'end'>;

/** As far as a hand shakes. */
const STILL = 8;
const pointOf = ({ clientX, clientY }: MouseEvent): Point => ({ x: clientX, y: clientY });
const isIn = (element: Element | undefined, point: Point): boolean =>
  element !== undefined && holds(element.getBoundingClientRect(), point);
const sizeOf = (element: Element | undefined): number => {
  const { width, height } = element?.getBoundingClientRect() ?? { width: 0, height: 0 };
  return width * height;
};
/** Where the keys are for typing or choosing. */
const TYPED = 'input, textarea, select, [contenteditable]';
const isTaken = ({ target, key }: KeyboardEvent): boolean =>
  target instanceof Element &&
  (target.closest(TYPED) !== null ||
    ((key === 'Enter' || key === ' ') && target.closest('button, a') !== null));

export function createCues(stand: HTMLElement, { front, run, isMoving }: CueTools) {
  const page = stand.ownerDocument;
  const ending = new AbortController();
  const { signal } = ending;
  /** What waits on this screen, or has waited already, by its key. */
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Where the pointer was last, wherever that is on the page. */
  let last: Point | undefined;
  /** The shapes that the pointer is over. `undefined` as long as the screen is new. */
  let over: ReadonlySet<string> | undefined;
  /** What is pressed, and where that began. */
  let pressed: { readonly from: Point; readonly at: ReadonlySet<string> } | undefined;
  let lasting: (Lasting & { readonly isOver: (point: Point) => boolean }) | undefined;
  /** Whether the press has done its thing already, and is no click any more. */
  let isSpent = false;

  const cues = (on: Hand): Doing[] =>
    front()?.doings.filter(({ trigger }) => trigger?.on === on) ?? [];
  const hit = (point: Point): Set<string> => {
    const now = front();
    const ids = new Set(now?.doings.flatMap(({ at, trigger }) => (trigger ? [at] : [])));
    return new Set([...ids].filter((id) => isIn(now?.elementOf(id), point)));
  };
  /** The one that begins at the innermost of these shapes. */
  const inner = (on: Hand, ids: ReadonlySet<string>): Doing | undefined =>
    cues(on)
      .filter(({ at }) => ids.has(at))
      .toSorted((a, b) => sizeOf(front()?.elementOf(a.at)) - sizeOf(front()?.elementOf(b.at)))[0];
  const keyed = (key: string): Doing | undefined =>
    front()?.doings.find(
      ({ trigger }) => trigger?.on === 'key' && trigger.key.toLowerCase() === key.toLowerCase(),
    );
  const finish = (): void => {
    const was = lasting;
    lasting = undefined;
    was?.end();
  };
  const start = (doing: Doing | undefined): boolean => {
    if (doing === undefined) return false;
    const rect = front()?.elementOf(doing.at)?.getBoundingClientRect();
    const made = run(doing);
    if (made === undefined) return true;
    const isOver = (point: Point): boolean =>
      (rect !== undefined && holds(rect, point)) || isIn(made.element, point);
    if (doing.trigger?.on === 'hover') lasting = { ...made, isOver };
    if (doing.trigger?.on === 'hold') lasting = { ...made, isOver: () => pressed !== undefined };
    return true;
  };
  const along = (point: Point): void => {
    if (lasting !== undefined && !lasting.isOver(point)) finish();
    if (isMoving() || lasting !== undefined) return;
    const before = over ?? (last === undefined ? new Set<string>() : hit(last));
    const now = hit(point);
    over = now;
    const came = new Set([...now].filter((id) => !before.has(id)));
    const gone = new Set([...before].filter((id) => !now.has(id)));
    if (!start(inner('leave', gone)) && !start(inner('enter', came))) start(inner('hover', came));
  };

  const on = <K extends keyof DocumentEventMap>(
    name: K,
    then: (event: DocumentEventMap[K]) => void,
  ): void => {
    page.addEventListener(name, then, { signal });
  };
  on('pointermove', (event) => {
    const point = pointOf(event);
    if (pressed !== undefined && distance(pressed.from, point) > STILL) {
      const pulled = inner('drag', pressed.at);
      if (pulled !== undefined) {
        pressed = undefined;
        isSpent = true;
        start(pulled);
      }
    }
    // A finger is over nothing before it presses
    if (event.pointerType !== 'touch') along(point);
    last = point;
  });
  stand.addEventListener(
    'pointerdown',
    (event) => {
      isSpent = false;
      if (event.button !== 0 || isMoving()) return;
      const from = pointOf(event);
      pressed = { from, at: hit(from) };
      const down = inner('down', pressed.at) ?? inner('hold', pressed.at);
      if (down === undefined) return;
      isSpent = true;
      start(down);
      // A real screen in a frame would else keep the end of it for itself
      if (event.isTrusted && lasting !== undefined) stand.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  on('pointerup', (event) => {
    const was = pressed;
    pressed = undefined;
    const point = pointOf(event);
    if (lasting !== undefined && !lasting.isOver(point)) finish();
    if (was === undefined || isSpent) return;
    const up = inner('up', new Set([...hit(point)].filter((id) => was.at.has(id))));
    if (up === undefined) return;
    isSpent = true;
    start(up);
  });
  on('pointercancel', () => {
    pressed = undefined;
    finish();
  });
  stand.addEventListener(
    'click',
    (event) => {
      // Not one that comes from the keys
      if (!isSpent || event.detail === 0) return;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true, signal },
  );
  on('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || isTaken(event)) return;
    const doing = keyed(pressOf(event));
    if (doing === undefined) return;
    event.preventDefault();
    start(doing);
  });

  watchFilms(stand, signal, (id, isMeant) => {
    start(front()?.doings.find(({ at, trigger }) => at === id && isMeant(trigger)));
  });

  let pads: (() => void) | undefined;
  /** The controller is only asked on a screen that goes by it. */
  const listen = (): void => {
    const isWanted =
      front()?.doings.some(({ trigger }) => trigger?.on === 'key' && isOfPad(trigger.key)) === true;
    if (isWanted === (pads !== undefined)) return;
    pads?.();
    pads = isWanted ? watchPads(page.defaultView, (key) => void start(keyed(key))) : undefined;
  };

  const wait = (): void => {
    listen();
    const doings = front()?.doings ?? [];
    const there = new Set(doings.map(({ key: name }) => name));
    timers.forEach((timer, name) => {
      if (there.has(name)) return;
      clearTimeout(timer);
      timers.delete(name);
    });
    doings.forEach((doing) => {
      const { key: name, trigger } = doing;
      if (trigger?.on !== 'wait' || timers.has(name)) return;
      const go = (): void => {
        start(front()?.doings.find((one) => one.key === name));
      };
      timers.set(name, setTimeout(go, trigger.time));
    });
  };
  const stop = (): void => {
    timers.forEach((timer) => {
      clearTimeout(timer);
    });
    timers.clear();
  };
  return {
    /** Another screen is in front now. */
    changed(): void {
      stop();
      over = undefined;
      wait();
    },
    /** Something else can be done on the same screen. What has waited there does not wait again. */
    refresh: wait,
    destroy(): void {
      stop();
      pads?.();
      ending.abort();
    },
  };
}
