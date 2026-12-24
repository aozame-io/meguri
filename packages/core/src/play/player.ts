/** Goes through the screens of a drawing one by one, as a reader of the finished app would. */
import { holds, minus, type Box } from '../canvas/geometry';
import { mark, paint, tidy } from '../canvas/marks';
import { boundsOf, sceneOf, type Scene } from '../draw/scene';
import { measureOn, measuring } from '../draw/text';
import { screenOf, type Screens } from '../editor/screens';
import type { Diagram, Page } from '../model';
import { nameOf, prototypeOf, type Move } from './moves';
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

const SVG = 'http://www.w3.org/2000/svg';
const px = (value: number): string => `${String(tidy(value))}px`;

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
    return { scene: now, prototype: prototypeOf(now, options.scenario, living), living };
  };
  let { scene, prototype, living } = viewOf(turning.page());
  const frame = page.createElement('div');
  frame.className = 'meguri-play';
  // The focus goes here with each screen: what was pressed is gone with the last one
  frame.tabIndex = -1;
  frame.setAttribute('role', 'group');
  host.append(frame);
  const first = prototype.start(options.start);
  let way: readonly string[] = first === undefined ? [] : [first];
  const at = (): string | undefined => way.at(-1);

  const fit = (): void => {
    const id = at();
    const box = id === undefined ? undefined : boundsOf(scene, id);
    if (box === undefined) return;
    // Never larger than it is: a real screen would look like another one
    const scale = Math.min(1, host.clientWidth / box.width, host.clientHeight / box.height);
    const left = Math.max(0, (host.clientWidth - box.width * scale) / 2);
    const top = Math.max(0, (host.clientHeight - box.height * scale) / 2);
    Object.assign(frame.style, {
      width: px(box.width),
      height: px(box.height),
      transform: `translate(${px(left)}, ${px(top)}) scale(${String(scale)})`,
    });
  };
  const picture = (id: string, isReal: boolean): Element => {
    const svg = page.createElementNS(SVG, 'svg');
    const { x, y, width, height } = boundsOf(scene, id) ?? { x: 0, y: 0, width: 1, height: 1 };
    // On a real screen, a shape without a text that leads on only marks a place of it
    const places = new Set(isReal ? prototype.from(id).map((move) => move.at) : []);
    const inside = prototype
      .inside(id)
      .filter((one) => !places.has(one) || nameOf(scene, one) !== '');
    const marks = [...(isReal ? [] : [id]), ...inside].flatMap((one) => scene.markOf(one) ?? []);
    const viewBox = [x, y, width, height].map((value) => String(tidy(value))).join(' ');
    paint(svg, mark('svg', { viewBox, 'aria-hidden': 'true' }, marks));
    return svg;
  };
  /** The places that can be pressed, by what they are for: the focus stays on one when the screen changes under it. */
  let buttons = new Map<string, HTMLButtonElement>();
  const presses = new Map<string, () => void>();
  const placed = (key: string, label: string, place: Box, press: () => void): HTMLButtonElement => {
    presses.set(key, press);
    const known = buttons.get(key);
    const button = known ?? page.createElement('button');
    if (known === undefined) button.addEventListener('click', () => presses.get(key)?.());
    button.type = 'button';
    button.setAttribute('aria-label', label);
    Object.assign(button.style, {
      translate: `${px(place.x)} ${px(place.y)}`,
      width: px(place.width),
      height: px(place.height),
    });
    return button;
  };
  /** Draws what the shapes look like now, and leaves a real screen as it is. */
  const draw = (id: string, real: Element | undefined): void => {
    const box = boundsOf(scene, id);
    const moves = prototype
      .from(id)
      .flatMap((move) => (move.place ? [{ ...move, id: move.at, place: move.place }] : []));
    const leading = new Set(moves.map((move) => move.at));
    const turns = [id, ...prototype.inside(id)].flatMap((one) => {
      // A line that begins there goes before
      const label = leading.has(one) ? undefined : turning.pressLabel(one);
      const own = boundsOf(scene, one);
      return label === undefined || own === undefined || box === undefined
        ? []
        : [{ id: one, label, place: { ...own, ...minus(own, box) } }];
    });
    const next = new Map([
      ...turns.map((turn): [string, HTMLButtonElement] => {
        const key = `turn ${turn.id}`;
        const button = placed(key, turn.label, turn.place, () => {
          press(turn.id);
        });
        button.dataset['turns'] = '';
        return [key, button];
      }),
      ...moves.map((move): [string, HTMLButtonElement] => {
        const key = `move ${move.line} ${move.to}`;
        return [key, placed(key, move.label, move.place, () => go(move))];
      }),
    ]);
    // The smaller one lies on the larger one, whichever comes first in the drawing
    const sized = [...turns.map(({ place }) => place), ...moves.map(({ place }) => place)]
      .map(({ width, height }, i) => ({ i, area: width * height }))
      .toSorted((a, b) => b.area - a.area);
    const all = [...next.values()];
    for (const [rank, { i }] of sized.entries())
      all[i]?.style.setProperty('z-index', String(rank + 1));
    const focused = [...buttons].find(([, button]) => button === page.activeElement)?.[0];
    buttons = next;
    const others = [...frame.children].filter((old) => old !== real);
    for (const old of others) old.remove();
    frame.append(picture(id, real !== undefined), ...all);
    if (focused !== undefined) (next.get(focused) ?? frame).focus({ preventScroll: true });
    fit();
  };
  let real: Element | undefined;
  const show = (): void => {
    const id = at();
    if (id === undefined) return;
    const shape = scene.placed.get(id)?.shape;
    const name = shape === undefined ? undefined : screenOf(shape);
    real = name === undefined ? undefined : options.screens?.(name);
    frame.setAttribute('aria-label', nameOf(scene, id));
    frame.toggleAttribute('data-real', real !== undefined);
    buttons = new Map();
    frame.replaceChildren(...(real === undefined ? [] : [real]));
    draw(id, real);
  };
  /** Takes the page as it is after something on it became another variant. */
  const refresh = (): void => {
    ({ scene, prototype, living } = viewOf(turning.page(), scene));
  };
  const redraw = (): void => {
    refresh();
    const id = at();
    if (id !== undefined) draw(id, real);
  };
  const press = (id: string): void => {
    if (!turning.press(id)) return;
    redraw();
    options.onChange?.();
  };
  /** The front one of those that change under the pointer. */
  const under = ({ clientX, clientY }: PointerEvent): string | undefined => {
    const id = at() ?? '';
    const [box, seen] = [boundsOf(scene, id), frame.getBoundingClientRect()];
    if (living.length === 0 || box === undefined || seen.width === 0) return undefined;
    const scale = seen.width / box.width;
    const point = {
      x: box.x + (clientX - seen.left) / scale,
      y: box.y + (clientY - seen.top) / scale,
    };
    const here = new Set([id, ...prototype.inside(id)]);
    const still = drawn(turning.still());
    // One that gets smaller under the pointer would else come and go
    return scene.order.findLast(
      ({ id: one }) =>
        living.includes(one) &&
        here.has(one) &&
        [scene, still].some((each) => {
          const own = boundsOf(each, one);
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
  frame.addEventListener('pointermove', point);
  // A real screen may keep the moves for itself
  frame.addEventListener('pointerover', point);
  frame.addEventListener('pointerleave', leave);
  const follow = (next: readonly string[]): void => {
    way = next;
    turning.hover(undefined);
    refresh();
    show();
    frame.focus({ preventScroll: true });
    options.onChange?.();
  };
  const go = ({ to }: Move): void => {
    follow([...way, to]);
  };
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  show();

  return {
    now() {
      const id = at();
      return id === undefined ? undefined : { id, name: nameOf(scene, id) };
    },
    moves: () => prototype.from(at() ?? ''),
    go,
    canGoBack: () => way.length > 1,
    back() {
      if (way.length > 1) follow(way.slice(0, -1));
    },
    canRestart: () => way.length > 1 || turning.isChanged(),
    restart() {
      turning.reset();
      follow(way.slice(0, 1));
    },
    destroy() {
      resize.disconnect();
      frame.remove();
    },
  };
}
