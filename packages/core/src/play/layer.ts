/** One screen of a drawing that is played: the real one or what is drawn, and the places on it that can be pressed. */
import { minus, type Box } from '../canvas/geometry';
import { mark, paint, tidy } from '../canvas/marks';
import { boundsOf, seenBounds, type Scene } from '../draw/scene';
import { screenOf, type Screens } from '../editor/screens';
import { nameOf, type Move, type Prototype } from './moves';

export type LayerTools = {
  /** What there is now: a press may have changed it. */
  readonly view: () => { readonly scene: Scene; readonly prototype: Prototype };
  readonly screens: Screens | undefined;
  /** What a press on a shape is called that turns it into something else; nothing for the others. */
  readonly pressLabel: (id: string) => string | undefined;
  readonly press: (id: string) => void;
  readonly go: (move: Move) => void;
};
export type Layer = {
  readonly id: string;
  readonly frame: HTMLElement;
  /** Draws what the shapes look like now, and leaves a real screen as it is. */
  readonly draw: () => void;
};

const SVG = 'http://www.w3.org/2000/svg';
export const px = (value: number): string => `${String(tidy(value))}px`;

export function createLayer(page: Document, id: string, tools: LayerTools): Layer {
  const { view, screens, pressLabel } = tools;
  const frame = page.createElement('div');
  frame.className = 'meguri-play';
  // The focus goes here with each screen: what was pressed is gone with the last one
  frame.tabIndex = -1;
  frame.setAttribute('role', 'group');
  const shape = view().scene.placed.get(id)?.shape;
  const name = shape === undefined ? undefined : screenOf(shape);
  const real = name === undefined ? undefined : screens?.(name);
  frame.setAttribute('aria-label', nameOf(view().scene, id));
  frame.toggleAttribute('data-real', real !== undefined);
  if (real !== undefined) frame.append(real);

  const picture = (): Element => {
    const { scene, prototype } = view();
    const svg = page.createElementNS(SVG, 'svg');
    const { x, y, width, height } = boundsOf(scene, id) ?? { x: 0, y: 0, width: 1, height: 1 };
    // On a real screen, a shape without a text that leads on only marks a place of it
    const places = new Set(real === undefined ? [] : prototype.from(id).map((move) => move.at));
    const inside = prototype
      .inside(id)
      .filter((one) => !places.has(one) || nameOf(scene, one) !== '');
    const marks = [...(real === undefined ? [id] : []), ...inside].flatMap(
      (one) => scene.markOf(one) ?? [],
    );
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
  const draw = (): void => {
    const { scene, prototype } = view();
    const box = boundsOf(scene, id);
    /** What is seen of a shape, from the corner of the screen. What is cut off cannot be pressed. */
    const spotOf = (one: string): Box | undefined => {
      const own = seenBounds(scene, one);
      return own && box && { ...own, ...minus(own, box) };
    };
    const moves = prototype.from(id).flatMap((move) => {
      const place = move.place && spotOf(move.at);
      return place === undefined ? [] : [{ ...move, place }];
    });
    const leading = new Set(moves.map((move) => move.at));
    const turns = [id, ...prototype.inside(id)].flatMap((one) => {
      // A line that begins there goes before
      const label = leading.has(one) ? undefined : pressLabel(one);
      const place = spotOf(one);
      return label === undefined || place === undefined ? [] : [{ id: one, label, place }];
    });
    const next = new Map([
      ...turns.map((turn): [string, HTMLButtonElement] => {
        const key = `turn ${turn.id}`;
        const button = placed(key, turn.label, turn.place, () => {
          tools.press(turn.id);
        });
        button.dataset['turns'] = '';
        return [key, button];
      }),
      ...moves.map((move): [string, HTMLButtonElement] => {
        const key = `move ${move.line} ${move.to}`;
        return [
          key,
          placed(key, move.label, move.place, () => {
            tools.go(move);
          }),
        ];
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
    frame.append(picture(), ...all);
    if (focused !== undefined) (next.get(focused) ?? frame).focus({ preventScroll: true });
  };
  draw();
  return { id, frame, draw };
}
