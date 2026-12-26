/**
 * Real screens in the drawing: a page of an app or a component in the box of a shape, over the picture of it. Which one
 * is in the data of the shape under the name `screen`, so it is in the file, and the panel for data changes it.
 *
 * They lie between the paper and what is drawn over it (`front.ts` draws what the drawing has before them), and a press goes through them to the shape below, so a screen is
 * chosen, moved and resized as any shape. Only the one that is in use takes the pointer and the keys itself.
 */
import { sameBox } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { cutBox } from '../draw/cutting';
import type { Scene } from '../draw/scene';
import type { Shape, Thing } from '../model';
import type { Placed } from '../shapes/place';
import { createFront } from './front';

/**
 * Makes what is shown for the name, such as an `<iframe>`. It fills the box; nothing leaves the shape as it is drawn. The
 * name comes from the file, so an app looks it up among its own screens and does not take it as an address.
 */
export type Screens = (name: string) => HTMLElement | undefined;

const NAME = 'screen';
/** The name of the screen that a shape shows. */
export function screenOf({ data }: Shape): string | undefined {
  const name = data?.find((datum) => datum.name === NAME)?.value;
  return name === '' ? undefined : name;
}
/** With another screen, or with none; the other data stays in its order. */
export function withScreen<T extends Thing>(thing: T, value: string | undefined): T {
  const data = thing.data ?? [];
  const has = data.some(({ name }) => name === NAME);
  const next =
    value === undefined
      ? data.filter(({ name }) => name !== NAME)
      : has
        ? data.map((datum) => (datum.name === NAME ? { name: NAME, value } : datum))
        : [...data, { name: NAME, value }];
  return { ...thing, data: next.length === 0 ? undefined : next };
}

/** On the screen from the corner of the drawing, before it is turned. */
function spotOf({ box, rotation }: Placed, { x, y, scale }: View): string {
  const [left, top] = [(box.x - x) * scale, (box.y - y) * scale];
  const [midX, midY] = [box.width / 2, box.height / 2];
  const turn =
    rotation === 0
      ? ''
      : ` translate(${String(midX)}px, ${String(midY)}px) rotate(${String(rotation)}deg) translate(${String(-midX)}px, ${String(-midY)}px)`;
  return `translate(${String(left)}px, ${String(top)}px) scale(${String(scale)})${turn}`;
}
/** What the frames that it lies in leave of it, by their sides. One that is turned is left whole. */
function cutOf(scene: Scene, id: string, { box, rotation }: Placed): string {
  const left = rotation === 0 ? cutBox(scene, id, box) : box;
  if (left === undefined) return 'inset(50%)';
  if (left === box || sameBox(left, box)) return '';
  const sides = [
    left.y - box.y,
    box.x + box.width - left.x - left.width,
    box.y + box.height - left.y - left.height,
    left.x - box.x,
  ];
  return `inset(${sides.map((side) => `${String(tidy(side))}px`).join(' ')})`;
}
/** Whether any of it may be in sight. A turned box is taken as the circle around it. */
function isNear({ box, rotation }: Placed, view: View, screen: Size): boolean {
  const { scale } = view;
  const out = rotation === 0 ? 0 : Math.hypot(box.width, box.height) / 2;
  const [left, top] = [(box.x - out - view.x) * scale, (box.y - out - view.y) * scale];
  return (
    left < screen.width &&
    top < screen.height &&
    left + (box.width + 2 * out) * scale > 0 &&
    top + (box.height + 2 * out) * scale > 0
  );
}

/** `place` is left out when the app has nothing for the name, so that it is not asked again for every frame. */
type Shown = {
  readonly name: string;
  readonly place: HTMLElement | undefined;
  /** It says why there is no screen, and has nothing to use. */
  readonly isReason?: boolean;
};
/** Why a shape has no screen yet, as the data `noStoryReason` of a flow says. */
const reasonOf = ({ data }: Shape): string =>
  data?.find(({ name }) => name === 'noStoryReason')?.value ?? '';
export type ScreenLayer = {
  draw: (scene: Scene, view: View, screen: Size) => void;
  /** Lets the pointer and the keys into the screen of that shape; with `undefined` into none. `false` when it shows none. */
  enter: (id: string | undefined) => boolean;
  used: () => string | undefined;
  /** Whether an event is for the screen in use, and not for the drawing. */
  holds: (target: EventTarget | null) => boolean;
  destroy: () => void;
};

export function createScreens(
  host: HTMLElement,
  { open, before, onUse }: { open: Screens; before: Element | undefined; onUse: () => void },
): ScreenLayer {
  const page = host.ownerDocument;
  const layer = page.createElement('div');
  layer.className = 'meguri-screens';
  if (before === undefined) host.append(layer);
  else before.before(layer);
  const drawFront = createFront(layer);
  const shown = new Map<string, Shown>();
  let used: string | undefined;
  const stop = new AbortController();

  const saying = (reason: string): HTMLElement => {
    const text = page.createElement('p');
    text.className = 'meguri-screen-reason';
    text.textContent = reason;
    return text;
  };
  const add = (id: string, name: string, reason: string | undefined): Shown => {
    const made = reason === undefined ? open(name) : saying(reason);
    let place: HTMLElement | undefined;
    if (made !== undefined) {
      place = page.createElement('div');
      place.className = 'meguri-screen';
      place.dataset['screen'] = id;
      place.tabIndex = -1;
      place.inert = true;
      place.append(made);
      layer.append(place);
    }
    const now = { name, place, isReason: reason !== undefined };
    shown.set(id, now);
    return now;
  };
  const drop = (id: string): void => {
    shown.get(id)?.place?.remove();
    shown.delete(id);
    if (used === id) used = undefined;
  };
  const enter = (id: string | undefined): boolean => {
    const wanted = id === undefined ? undefined : shown.get(id);
    const next = wanted?.isReason === true ? undefined : wanted?.place;
    if (id !== undefined && next === undefined) return false;
    if (id === used) return true;
    const last = used === undefined ? undefined : shown.get(used)?.place;
    used = id;
    if (last !== undefined) last.inert = true;
    if (next !== undefined) {
      next.inert = false;
      const [inside] = next.children;
      (inside instanceof HTMLIFrameElement ? inside : next).focus({ preventScroll: true });
    }
    onUse();
    return true;
  };
  const holds = (target: EventTarget | null): boolean =>
    target instanceof Node && layer.contains(target);
  // A press or the focus elsewhere on the page ends the use. A press on nothing moves no focus, so it is not enough
  const leave = ({ target }: Event): void => {
    if (used !== undefined && !holds(target)) enter(undefined);
  };
  ['pointerdown', 'focusin'].forEach((name) => {
    page.addEventListener(name, leave, { signal: stop.signal, capture: true });
  });

  return {
    enter,
    used: () => used,
    holds,
    draw(scene, view, screen) {
      const left = new Set(shown.keys());
      let depth = 0;
      scene.order.forEach(({ id }) => {
        const placed = scene.placed.get(id);
        if (placed === undefined) return;
        const screenName = screenOf(placed.shape);
        const reason = screenName === undefined ? reasonOf(placed.shape) : undefined;
        const name = screenName ?? reason ?? '';
        if (name === '') return;
        left.delete(id);
        depth += 1;
        let now = shown.get(id);
        const near = isNear(placed, view, screen);
        if (now !== undefined && (now.name !== name || now.isReason !== (reason !== undefined))) {
          drop(id);
          now = undefined;
        }
        // One that was never in sight is not loaded; one that was keeps what was done in it
        if (now === undefined && near) now = add(id, name, reason);
        if (now?.place === undefined) return;
        const { style } = now.place;
        style.display = near ? '' : 'none';
        if (!near) return;
        style.width = `${String(placed.box.width)}px`;
        style.height = `${String(placed.box.height)}px`;
        style.transform = spotOf(placed, view);
        style.clipPath = cutOf(scene, id, placed);
        // Not by their order in the page: an `<iframe>` that is put elsewhere loads anew
        style.zIndex = String(depth);
        const { opacity } = (placed.ruled ?? placed.shape).look;
        style.opacity = opacity === 1 ? '' : String(opacity);
      });
      left.forEach((id) => {
        drop(id);
      });
      drawFront(
        scene,
        view,
        new Set([...shown].flatMap(([id, { place }]) => (place === undefined ? [] : [id]))),
      );
    },
    destroy() {
      stop.abort();
      layer.remove();
    },
  };
}
