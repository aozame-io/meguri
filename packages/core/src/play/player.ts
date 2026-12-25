/** Goes through the screens of a drawing one by one, as a reader of the finished app would. */
import { holds, type Box } from '../canvas/geometry';
import { boundsOf, sceneOf, type Scene } from '../draw/scene';
import { measureOn, measuring } from '../draw/text';
import type { Screens } from '../editor/screens';
import type { Diagram, Page } from '../model';
import type { Passage } from '../passage';
import { cornerRadius } from '../shapes/corners';
import { canRound } from '../shapes/forms';
import { createLayer, type Layer } from './layer';
import { nameOf, prototypeOf, type Move } from './moves';
import { pass } from './passing';
import { scrollingOn } from './scrolling';
import { px } from './sizes';
import { turningOf } from './turning';

export type PlayerOptions = {
  readonly page: Page;
  /** The drawing that the page is of. Without it, only components on the page itself have other variants. */
  readonly diagram?: Pick<Diagram, 'pages'> | undefined;
  /** What a shape shows whose data has a `screen`. The others are shown as they are drawn. */
  readonly screens?: Screens | undefined;
  /** The id of the shape to begin with, or of one on it. Left out, the first screen that no line leads to. */
  readonly start?: string | undefined;
  /** The id of a scenario (`scenariosOf`): only its screens and moves are there. Left out, all of them. */
  readonly scenario?: string | undefined;
  /** Another screen is shown, or something on it was pressed. */
  readonly onChange?: () => void;
};
export type Player = {
  /** What is shown now; `undefined` when the page has no screens. */
  readonly now: () => { readonly id: string; readonly name: string } | undefined;
  /** Where it can go from there. Those with a `place` are buttons on the screen too. */
  readonly moves: () => readonly Move[];
  readonly go: (move: Move) => void;
  readonly canGoBack: () => boolean;
  readonly back: () => void;
  /** Whether anything is different from how it began. */
  readonly canRestart: () => boolean;
  /** To where it began. */
  readonly restart: () => void;
  readonly destroy: () => void;
};

/** A step of the way: a screen, and how it came. */
type Step = { readonly id: string; readonly by: Passage | undefined };
/** A screen that is seen, with what darkens the one behind it when it is laid over that. */
type Shown = Layer & { readonly step: Step; readonly shade?: HTMLElement };
/** What is seen of the way: the last screen, and those that it and others are laid over. */
const seenOf = (way: readonly Step[]): readonly Step[] =>
  way.slice(
    Math.max(
      0,
      way.findLastIndex(({ by }) => by?.as !== 'over'),
    ),
  );

/** `end` is 0 at the start of the room, and 1 at the end. */
const along = (from: number, room: number, end: number): number => Math.max(0, from + room * end);
const put = ({ style }: HTMLElement, { x, y, width, height, scale }: Box & { scale: number }) =>
  Object.assign(style, {
    width: px(width / scale),
    height: px(height / scale),
    transform: `translate(${px(x)}, ${px(y)}) scale(${String(scale)})`,
  });

/** Fills `host`, which the page gives a size. */
export function createPlayer(host: HTMLElement, options: PlayerOptions): Player {
  const page = host.ownerDocument;
  const measure = measureOn(options.page, measuring(page));
  const turning = turningOf(options.diagram ?? { pages: [options.page] }, options.page, measure);
  const scenes = new WeakMap<Page, Scene>();
  const drawn = (shown: Page, before?: Scene): Scene => {
    const made = scenes.get(shown) ?? sceneOf(shown, { measure, live: true }, before);
    scenes.set(shown, made);
    return made;
  };
  const viewOf = (shown: Page, before?: Scene) => {
    const [now, living] = [drawn(shown, before), turning.living()];
    return {
      scene: now,
      prototype: prototypeOf(now, options.scenario, [...living, ...scrollingOn(shown)]),
      living,
    };
  };
  let view = viewOf(turning.page());
  const stand = page.createElement('div');
  stand.className = 'meguri-player';
  host.append(stand);
  const first = view.prototype.start(options.start);
  let way: readonly Step[] = first === undefined ? [] : [{ id: first, by: undefined }];
  /** From the back to the front. */
  let layers: readonly Shown[] = [];
  let endPassing: (() => void) | undefined;

  /** Where a screen stands, and how large it is seen. */
  const placeOf = (id: string, base?: Box & { scale: number }, by?: Passage) => {
    const box = boundsOf(view.scene, id) ?? { width: 1, height: 1 };
    // Never larger than it is: a real screen would look like another one
    const most = base?.scale ?? 1;
    const scale = Math.min(most, host.clientWidth / box.width, host.clientHeight / box.height);
    const [width, height] = [box.width * scale, box.height * scale];
    const around = base ?? { x: 0, y: 0, width: host.clientWidth, height: host.clientHeight };
    const { side } = by ?? {};
    return {
      x: along(around.x, around.width - width, side === 'left' ? 0 : side === 'right' ? 1 : 0.5),
      y: along(around.y, around.height - height, side === 'top' ? 0 : side === 'bottom' ? 1 : 0.5),
      width,
      height,
      scale,
    };
  };
  const fit = (): void => {
    const [back] = layers;
    if (back === undefined) return;
    const base = placeOf(back.id);
    // The shade has the corners of what is drawn; a real screen has none that we know of
    const shape = 'real' in back.frame.dataset ? undefined : view.scene.placed.get(back.id)?.shape;
    const isRound = shape !== undefined && shape.look.rounded && canRound(shape.shape);
    const borderRadius = px(isRound ? cornerRadius(shape) : 0);
    layers.forEach((layer) => {
      put(layer.frame, layer === back ? base : placeOf(layer.id, base, layer.step.by));
      if (layer.shade === undefined) return;
      put(layer.shade, base);
      Object.assign(layer.shade.style, { borderRadius });
    });
  };
  const back = (): void => {
    if (way.length > 1) follow(way.slice(0, -1), way.at(-1)?.by);
  };
  const go = ({ to, passage }: Move): void => {
    // From a dialog to the screen behind it is the way back
    const behind = layers.findLastIndex((layer, i) => layer.id === to && i < layers.length - 1);
    if (behind === -1) follow([...way, { id: to, by: passage }]);
    else follow(way.slice(0, way.length - (layers.length - 1 - behind)), way.at(-1)?.by);
  };
  const press = (id: string): void => {
    if (!turning.press(id)) return;
    redraw();
    options.onChange?.();
  };
  /** The front one of those that change under the pointer. */
  const under = ({ clientX, clientY }: PointerEvent): string | undefined => {
    const { scene, prototype, living } = view;
    const front = layers.at(-1);
    if (front === undefined || living.length === 0) return undefined;
    const [box, seen] = [boundsOf(scene, front.id), front.frame.getBoundingClientRect()];
    if (box === undefined || seen.width === 0) return undefined;
    const scale = seen.width / box.width;
    const point = {
      x: box.x + (clientX - seen.left) / scale,
      y: box.y + (clientY - seen.top) / scale,
    };
    const here = new Set([front.id, ...prototype.inside(front.id)]);
    const still = drawn(turning.still());
    // One that gets smaller under the pointer would else come and go
    return scene.order.findLast(
      ({ id: one }) =>
        living.includes(one) &&
        here.has(one) &&
        [scene, still].some((each) => {
          const own = front.boxIn(each, one);
          return own !== undefined && holds(own, point);
        }),
    )?.id;
  };
  const point = (event: PointerEvent): void => {
    // A finger is over nothing before it presses
    if (event.pointerType !== 'touch' && turning.hover(under(event))) redraw();
  };
  const leave = (): void => {
    if (turning.hover(undefined)) redraw();
  };
  const made = (step: Step): Shown => {
    const layer = createLayer(page, step.id, {
      view: () => view,
      screens: options.screens,
      pressLabel: (id) => turning.pressLabel(id),
      press,
      go,
    });
    layer.frame.addEventListener('pointermove', point);
    // A real screen may keep the moves for itself
    layer.frame.addEventListener('pointerover', point);
    layer.frame.addEventListener('pointerleave', leave);
    if (step.by?.as !== 'over') return { ...layer, step };
    const shade = page.createElement('div');
    shade.className = 'meguri-play-shade';
    // As beside a menu; the window has a button for it too
    shade.addEventListener('click', back);
    return { ...layer, step, shade };
  };
  const partsOf = (some: readonly Shown[]): HTMLElement[] =>
    some.flatMap(({ frame, shade }) => (shade === undefined ? [frame] : [shade, frame]));
  /** Shows the end of the way. `undone` is how the screen came that goes away now. */
  const show = (undone?: Passage): void => {
    endPassing?.();
    const steps = seenOf(way);
    const differs = steps.findIndex((step, i) => layers[i]?.step !== step);
    const kept = layers.slice(0, differs === -1 ? steps.length : differs);
    const gone = layers.slice(kept.length);
    const come = steps.slice(kept.length).map(made);
    kept.forEach(({ draw }) => {
      draw();
    });
    layers = [...kept, ...come];
    const next = partsOf(come);
    // Going back, what goes away lies in front
    if (undone === undefined) stand.append(...next);
    else (partsOf(kept).at(-1) ?? stand)[kept.length === 0 ? 'prepend' : 'after'](...next);
    [...layers, ...gone].forEach(({ frame }) => {
      frame.toggleAttribute('inert', frame !== layers.at(-1)?.frame);
    });
    fit();
    const passage = undone ?? (gone.length > 0 || kept.length > 0 ? way.at(-1)?.by : undefined);
    const clear = (): void => {
      partsOf(gone).forEach((old) => {
        old.remove();
      });
    };
    if (passage === undefined) {
      clear();
      return;
    }
    const isBack = undone !== undefined;
    endPassing = pass(
      {
        host,
        passage,
        isBack,
        come: come.map(({ frame }) => frame),
        gone: gone.map(({ frame }) => frame),
        shades: (isBack ? gone : come).flatMap(({ shade }) => shade ?? []),
      },
      clear,
    );
  };
  const refresh = (): void => {
    view = viewOf(turning.page(), view.scene);
  };
  /** Takes the page as it is after something on it became another variant. */
  const redraw = (): void => {
    refresh();
    layers.forEach(({ draw }) => {
      draw();
    });
    fit();
  };
  function follow(next: readonly Step[], undone?: Passage): void {
    way = next;
    turning.hover(undefined);
    refresh();
    show(undone);
    layers.at(-1)?.frame.focus({ preventScroll: true });
    options.onChange?.();
  }
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  show();

  return {
    now() {
      const id = way.at(-1)?.id;
      return id === undefined ? undefined : { id, name: nameOf(view.scene, id) };
    },
    moves: () => view.prototype.from(way.at(-1)?.id ?? ''),
    go,
    canGoBack: () => way.length > 1,
    back,
    canRestart: () => way.length > 1 || turning.isChanged(),
    restart() {
      turning.reset();
      follow(way.slice(0, 1));
    },
    destroy() {
      endPassing?.();
      resize.disconnect();
      stand.remove();
    },
  };
}
