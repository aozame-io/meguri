/**
 * Real screens in the drawing: a page of an app or a component in the box of a shape, over the picture of it. Which one
 * is in the data of the shape under the name `screen`, so it is in the file, and the panel for data changes it.
 *
 * They lie between the paper and what is drawn over it (`front.ts` draws what the drawing has before them), and a press goes through them to the shape below, so a screen is
 * chosen, moved and resized as any shape. Only the one that is in use takes the pointer and the keys itself.
 */
import { datumOf, withDatum } from '../about';
import { sameBox } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { catalogOf, propsOf, propsTextOf } from '../catalog/placed';
import { storySize } from '../catalog/storySize';
import type { Props } from '../catalog/values';
import { cutBox } from '../draw/cutting';
import { framePicture } from '../draw/framePicture';
import type { Scene } from '../draw/scene';
import type { ScreenPictures } from '../draw/standIns';
import type { Shape, Thing } from '../model';
import type { Placed } from '../shapes/place';
import type { Editor } from './editor';
import { createFitting } from './fitting';
import { createFront } from './front';

/** What the shape says beside the name of its screen. */
export type ScreenAsk = {
  /** The address of the catalog that the shape takes a part from. */
  readonly catalog: string | undefined;
  /** What was set for the part. */
  readonly props: Props;
  /** Hears from now on when other props are set. A screen that does not listen is made anew for them. */
  readonly follow: (told: (props: Props) => void) => void;
};
/**
 * Makes what is shown for the name, such as an `<iframe>`. It fills the box; nothing leaves the shape as it is drawn. The
 * name comes from the file, so an app looks it up among its own screens and does not take it as an address.
 */
export type Screens = (name: string, ask: ScreenAsk) => HTMLElement | undefined;

const NAME = 'screen';
/** The name of the screen that a shape shows. */
export const screenOf = (shape: Shape): string | undefined => datumOf(shape, NAME);
/** With another screen, or with none; the other data stays in its order. */
export const withScreen = <T extends Thing>(thing: T, value: string | undefined): T =>
  withDatum(thing, NAME, value);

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
  readonly catalog: string | undefined;
  readonly place: HTMLElement | undefined;
  /** What it was last shown with. */
  props: string | undefined;
  readonly tell: ((props: Props) => void) | undefined;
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
  /** Asks again for those that the app had nothing for. */
  renew: () => void;
  /** Pictures of those that are frames whose page can be read, by the ids of their shapes. */
  pictures: () => Promise<ScreenPictures>;
  /** Whether an event is for the screen in use, and not for the drawing. */
  holds: (target: EventTarget | null) => boolean;
  destroy: () => void;
};

export function createScreens(
  host: HTMLElement,
  editor: Editor,
  { open, before, onUse }: { open: Screens; before: Element | undefined; onUse: () => void },
): ScreenLayer {
  const page = host.ownerDocument;
  const layer = page.createElement('div');
  layer.className = 'meguri-screens';
  if (before === undefined) host.append(layer);
  else before.before(layer);
  const drawFront = createFront(layer);
  const fitting = createFitting(editor, onUse);
  const shown = new Map<string, Shown>();
  let used: string | undefined;
  const stop = new AbortController();

  const saying = (reason: string): HTMLElement => {
    const text = page.createElement('p');
    text.className = 'meguri-screen-reason';
    text.textContent = reason;
    return text;
  };
  const add = (id: string, name: string, shape: Shape, reason?: string): Shown => {
    const [catalog, props] = [catalogOf(shape), propsOf(shape)];
    let tell: Shown['tell'];
    const ask: ScreenAsk = {
      catalog,
      props,
      follow(told) {
        tell = told;
      },
    };
    const made = reason === undefined ? open(name, ask) : saying(reason);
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
    const isReason = reason !== undefined;
    const now: Shown = { name, catalog, place, isReason, props: propsTextOf(shape), tell };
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
  /** Whether the screen goes on with the props of the shape. */
  const kept = (now: Shown, shape: Shape): boolean => {
    const text = propsTextOf(shape);
    if (now.props === text) return true;
    if (now.place !== undefined && now.tell === undefined) return false;
    now.props = text;
    now.tell?.(propsOf(shape));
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
  page.defaultView?.addEventListener(
    'message',
    ({ source, data }: MessageEvent<unknown>) => {
      const size = storySize(data);
      if (size === undefined || source === null) return;
      const [id] =
        [...shown].find(
          ([, { place }]) => place?.querySelector('iframe')?.contentWindow === source,
        ) ?? [];
      if (id !== undefined) fitting.heard(id, size);
    },
    { signal: stop.signal },
  );

  return {
    enter,
    used: () => used,
    renew() {
      [...shown]
        .filter(([, { place }]) => place === undefined)
        .forEach(([id]) => {
          shown.delete(id);
        });
    },
    async pictures() {
      const taken = await Promise.all(
        [...shown].map(async ([id, { place }]) => {
          const frame = place?.querySelector('iframe');
          return [id, frame ? await framePicture(frame) : undefined] as const;
        }),
      );
      return new Map(
        taken.flatMap(([id, picture]) => (picture === undefined ? [] : [[id, picture]])),
      );
    },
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
        const { shape } = placed;
        const isOther =
          now !== undefined &&
          (now.name !== name ||
            now.isReason !== (reason !== undefined) ||
            now.catalog !== catalogOf(shape));
        if (isOther || (now !== undefined && !kept(now, shape))) {
          drop(id);
          now = undefined;
        }
        // One that was never in sight is not loaded; one that was keeps what was done in it
        if (now === undefined && near) now = add(id, name, shape, reason);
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
      fitting.follow();
    },
    destroy() {
      stop.abort();
      layer.remove();
    },
  };
}
