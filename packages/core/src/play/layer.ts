/** One screen of a drawing that is played: the real one or what is drawn, and the places on it that can be pressed. */
import type { Box } from '../canvas/geometry';
import { mark, paint, tidy } from '../canvas/marks';
import { catalogOf, propsOf } from '../catalog/placed';
import { boundsOf, type Scene } from '../draw/scene';
import { screenOf, type Screens } from '../editor/screens';
import { nameOf, type Move, type Prototype } from './moves';
import { createAreas, type Spot } from './scrollAreas';
import { scrolledScreen } from './scrolling';
import { px } from './sizes';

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
  /** Where a shape of that scene is seen, as far as things are scrolled now. */
  readonly boxIn: (scene: Scene, id: string) => Box | undefined;
};

const SVG = 'http://www.w3.org/2000/svg';

/** How long the places are shown, in milliseconds. */
const SHOWN = 800;

const put = ({ style }: HTMLElement, { x, y, width, height }: Box) =>
  Object.assign(style, {
    translate: `${px(x)} ${px(y)}`,
    width: px(width),
    height: px(height),
  });
const sizeOf = ({ width, height }: Box): number => width * height;

export function createLayer(page: Document, id: string, tools: LayerTools): Layer {
  const { view, screens, pressLabel } = tools;
  const frame = page.createElement('div');
  frame.className = 'meguri-play';
  // The focus goes here with each screen: what was pressed is gone with the last one
  frame.tabIndex = -1;
  frame.setAttribute('role', 'group');
  const shape = view().scene.placed.get(id)?.shape;
  const name = shape === undefined ? undefined : screenOf(shape);
  const real =
    shape === undefined || name === undefined
      ? undefined
      : screens?.(name, {
          catalog: catalogOf(shape),
          props: propsOf(shape),
          // Nothing sets them while it is played
          follow: () => undefined,
        });
  frame.setAttribute('aria-label', nameOf(view().scene, id));
  frame.toggleAttribute('data-real', real !== undefined);
  if (real !== undefined) frame.append(real);

  let shown: ReturnType<typeof setTimeout> | undefined;
  // Nothing marks the places that lead on, so a press beside them shows for a moment where they are
  frame.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element) || target.closest('button') !== null) return;
    if (real?.contains(target) === true) return;
    clearTimeout(shown);
    frame.dataset['shows'] = '';
    shown = setTimeout(() => {
      delete frame.dataset['shows'];
    }, SHOWN);
  });

  const svg = page.createElementNS(SVG, 'svg');
  frame.append(svg);
  const areas = createAreas(frame, id, () => {
    picture();
  });
  const picture = (): void => {
    const { scene, prototype } = view();
    const { markOf } = scrolledScreen(scene, id, (one) => areas.scrolledBy(one));
    const { x, y, width, height } = boundsOf(scene, id) ?? { x: 0, y: 0, width: 1, height: 1 };
    // On a real screen, a shape without a text that leads on only marks a place of it
    const places = new Set(real === undefined ? [] : prototype.from(id).map((move) => move.at));
    const inside = prototype
      .inside(id)
      .filter((one) => !places.has(one) || nameOf(scene, one) !== '');
    const marks = [...(real === undefined ? [id] : []), ...inside].flatMap(
      (one) => markOf(one) ?? [],
    );
    const viewBox = [x, y, width, height].map((value) => String(tidy(value))).join(' ');
    paint(svg, mark('svg', { viewBox, 'aria-hidden': 'true' }, marks));
  };
  /** The places that can be pressed, by what they are for: the focus stays on one when the screen changes under it. */
  let buttons = new Map<string, HTMLButtonElement>();
  const presses = new Map<string, () => void>();
  const placed = (
    key: string,
    { label, spot: { box } }: { label: string; spot: Spot },
    press: () => void,
  ): HTMLButtonElement => {
    presses.set(key, press);
    const known = buttons.get(key);
    const button = known ?? page.createElement('button');
    if (known === undefined) button.addEventListener('click', () => presses.get(key)?.());
    button.type = 'button';
    button.setAttribute('aria-label', label);
    put(button, box);
    return button;
  };
  const draw = (): void => {
    const { scene, prototype } = view();
    const inside = [...(real === undefined ? [id] : []), ...prototype.inside(id)];
    const laid = areas.lay(scene, inside);
    const moves = prototype.from(id).flatMap((move) => {
      const spot = move.place && areas.spotOf(scene, move.at);
      return spot === undefined ? [] : [{ ...move, spot }];
    });
    const leading = new Set(moves.map((move) => move.at));
    const turns = [id, ...prototype.inside(id)].flatMap((one) => {
      // A line that begins there goes before
      const label = leading.has(one) ? undefined : pressLabel(one);
      const spot = areas.spotOf(scene, one);
      return label === undefined || spot === undefined ? [] : [{ id: one, label, spot }];
    });
    const next = new Map([
      ...turns.map((turn): [string, HTMLButtonElement] => {
        const key = `turn ${turn.id}`;
        const button = placed(key, turn, () => {
          tools.press(turn.id);
        });
        button.dataset['turns'] = '';
        return [key, button];
      }),
      ...moves.map((move): [string, HTMLButtonElement] => {
        const key = `move ${move.line} ${move.to}`;
        return [
          key,
          placed(key, move, () => {
            tools.go(move);
          }),
        ];
      }),
    ]);
    // The smaller one lies on the larger one, whichever comes first in the drawing
    const spots = [...turns, ...moves].map(({ spot }) => spot);
    const all = [...next.values()].flatMap((place, i) => {
      const spot = spots[i];
      return spot === undefined ? [] : [{ ...spot, place }];
    });
    const sized = [...all, ...laid].toSorted((a, b) => sizeOf(b.box) - sizeOf(a.box));
    sized.forEach(({ place }, rank) => {
      place.style.setProperty('z-index', String(rank + 1));
    });
    laid.forEach(({ place, box }) => {
      put(place, box);
    });
    const focused = [...buttons].find(([, button]) => button === page.activeElement)?.[0];
    buttons.forEach((old) => {
      old.remove();
    });
    buttons = next;
    all.forEach(({ on, place }) => {
      on.append(place);
    });
    picture();
    if (focused !== undefined) (next.get(focused) ?? frame).focus({ preventScroll: true });
  };
  draw();
  return {
    id,
    frame,
    draw,
    boxIn: (scene, one) => scrolledScreen(scene, id, (each) => areas.scrolledBy(each)).seenBox(one),
  };
}
