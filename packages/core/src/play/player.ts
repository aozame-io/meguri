/** Goes through the screens of a drawing one by one, as a reader of the finished app would. */
import { mark, paint, tidy } from '../canvas/marks';
import { boundsOf, sceneOf } from '../draw/scene';
import { measureOn, measuring } from '../draw/text';
import { screenOf, type Screens } from '../editor/screens';
import type { Page } from '../model';
import { nameOf, prototypeOf, type Move } from './moves';

export type PlayerOptions = {
  readonly page: Page;
  /** What a shape shows whose data has a `screen`. The others are shown as they are drawn. */
  readonly screens?: Screens | undefined;
  /** The id of the shape to begin with, or of one on it. Left out, the first screen that no line leads to. */
  readonly start?: string | undefined;
  /** The id of a scenario (`scenariosOf`): only its screens and moves are there. Left out, all of them. */
  readonly scenario?: string | undefined;
  /** Another screen is shown. */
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
  /** To where it began. */
  readonly restart: () => void;
  readonly destroy: () => void;
};

const SVG = 'http://www.w3.org/2000/svg';
const px = (value: number): string => `${String(tidy(value))}px`;

/** Fills `host`, which the page gives a size. */
export function createPlayer(host: HTMLElement, options: PlayerOptions): Player {
  const page = host.ownerDocument;
  const scene = sceneOf(options.page, {
    measure: measureOn(options.page, measuring(page)),
    live: true,
  });
  const prototype = prototypeOf(scene, options.scenario);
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
  const show = (): void => {
    const id = at();
    if (id === undefined) return;
    const shape = scene.placed.get(id)?.shape;
    const name = shape === undefined ? undefined : screenOf(shape);
    const real = name === undefined ? undefined : options.screens?.(name);
    const places = prototype.from(id).flatMap((move) => {
      if (move.place === undefined) return [];
      const button = page.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', move.label);
      const { x, y, width, height } = move.place;
      Object.assign(button.style, {
        translate: `${px(x)} ${px(y)}`,
        width: px(width),
        height: px(height),
      });
      button.addEventListener('click', () => {
        go(move);
      });
      return [button];
    });
    frame.setAttribute('aria-label', nameOf(scene, id));
    frame.toggleAttribute('data-real', real !== undefined);
    frame.replaceChildren(
      ...(real === undefined ? [] : [real]),
      picture(id, real !== undefined),
      ...places,
    );
    fit();
  };
  const follow = (next: readonly string[]): void => {
    way = next;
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
    restart() {
      follow(way.slice(0, 1));
    },
    destroy() {
      resize.disconnect();
      frame.remove();
    },
  };
}
