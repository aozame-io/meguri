/** One screen of a drawing that is played: the real one or what is drawn, and the places on it that can be pressed. */
import { ThingId, sure } from '../brands';
import { add, minus, type Box, type Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import { catalogOf, propsOf } from '../catalog/placed';
import { framesOf } from '../draw/cutting';
import { insetOf } from '../draw/inset';
import { boundsOf, type Scene } from '../draw/scene';
import { screenOf, type Screens } from '../editor/screens';
import { isUnheld, type FilmAct } from '../trigger';
import { askWay } from './choosing';
import type { Doing } from './doings';
import { createFilms } from './films';
import { nameOf } from './moves';
import { saidBy } from './saying';
import { createAreas, type Spot } from './scrollAreas';
import { scrolledScreen } from './scrolling';
import { px } from './sizes';
import type { View } from './views';

export type LayerTools = {
  /** What there is now: a press may have changed it. */
  readonly view: () => View;
  readonly screens: Screens | undefined;
  /** What a press on a shape is called that turns it into something else; nothing for the others. */
  readonly pressLabel: (id: ThingId) => string | undefined;
  readonly press: (id: ThingId) => void;
  readonly act: (doing: Doing) => void;
};
export type Layer = {
  readonly id: ThingId;
  readonly frame: HTMLElement;
  /** Draws what the shapes look like now, and leaves a real screen as it is. */
  readonly draw: () => void;
  /** Only puts what is there where it is by now. */
  readonly move: () => void;
  /** Where a shape of that scene is seen, as far as things are scrolled now. */
  readonly boxIn: (scene: Scene, id: ThingId) => Box | undefined;
  /** The place of a shape that something begins at, or the whole screen. */
  readonly elementOf: (id: ThingId) => HTMLElement | undefined;
  /** Does that with its videos. */
  readonly direct: (act: FilmAct) => void;
  /** Whether it is a real screen, and not what is drawn. */
  readonly isReal: boolean;
  /** How far a frame on it is scrolled. */
  readonly scrolledBy: (id: ThingId) => Point;
  /** Scrolls until that shape is in sight. */
  readonly reveal: (id: ThingId, isCalm: boolean) => void;
};

/** What the button of a video without a name is called: a sign that every reader knows. */
const PLAY = '▶';
/** How long the places are shown, in milliseconds. */
const SHOWN = 800;

const put = ({ style }: HTMLElement, { x, y, width, height }: Box) =>
  Object.assign(style, {
    translate: `${px(x)} ${px(y)}`,
    width: px(width),
    height: px(height),
  });
const from = (box: Box, corner: Point): Box => ({ ...box, ...minus(box, corner) });
const sizeOf = ({ width, height }: Box): number => width * height;

export function createLayer(page: Document, id: ThingId, tools: LayerTools): Layer {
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
    const whole = view()
      .doings(id)
      .find(
        ({ at, trigger, does }) =>
          at === id && trigger === undefined && does.every((one) => !('go' in one)),
      );
    if (whole !== undefined) {
      tools.act(whole);
      return;
    }
    clearTimeout(shown);
    frame.dataset['shows'] = '';
    shown = setTimeout(() => {
      delete frame.dataset['shows'];
    }, SHOWN);
  });

  const films = createFilms(frame, () => {
    if (frame.isConnected) draw();
  });
  const areas = createAreas(frame, id, () => {
    picture();
  });
  const picture = (): void => {
    const { scene, prototype, doings } = view();
    const { markOf, seenBox, shiftOf } = scrolledScreen(scene, id, (one) => areas.scrolledBy(one));
    const { x, y, width, height } = boundsOf(scene, id) ?? { x: 0, y: 0, width: 1, height: 1 };
    // On a real screen, a shape without a text that leads on only marks a place of it
    const places = new Set(real === undefined ? [] : doings(id).map(({ at }) => at));
    const inside = prototype
      .inside(id)
      .filter((one) => !places.has(one) || nameOf(scene, one) !== '');
    const marks = [...(real === undefined ? [id] : []), ...inside].flatMap((one) => {
      const look = markOf(one);
      return look === undefined ? [] : [{ id: one, mark: look }];
    });
    const viewBox = [x, y, width, height].map((value) => String(tidy(value))).join(' ');
    films.paint(viewBox, marks, (one) => {
      const at = scene.placed.get(one);
      const left = at?.shape.film && seenBox(one);
      if (at === undefined || left === undefined) return undefined;
      const placed = { ...at.box, ...add(at.box, shiftOf(one)) };
      return {
        shape: at.shape,
        rotation: at.rotation,
        box: from(placed, { x, y }),
        // One that is turned is left whole, as real screens are
        cut: at.rotation === 0 ? insetOf(placed, left, framesOf(scene, one)) : '',
      };
    });
  };
  /** The places that can be pressed, by what they are for: the focus stays on one when the screen changes under it. */
  let buttons = new Map<string, HTMLButtonElement>();
  const runs = new Map<string, (event: MouseEvent) => void>();
  /** One of the buttons of each shape. */
  let elements = new Map<string, HTMLElement>();
  let standing: readonly { readonly id: ThingId; readonly place: HTMLElement }[] = [];
  /** Where a shape can be pressed now. One that has not come into sight yet has its place, and nobody sees that. */
  const spotNow = (one: ThingId): (Spot & { readonly isSeen: boolean }) | undefined => {
    const { scene, still } = view();
    const spot = areas.spotOf(scene, one);
    if (spot !== undefined || scene === still) return spot && { ...spot, isSeen: true };
    const drawn = areas.spotOf(still, one);
    return drawn && { ...drawn, isSeen: false };
  };
  const placed = (
    key: string,
    { label, spot: { box } }: { label: string; spot: Spot },
    press: (event: MouseEvent) => void,
  ): HTMLButtonElement => {
    runs.set(key, press);
    const known = buttons.get(key);
    const button = known ?? page.createElement('button');
    if (known === undefined) button.addEventListener('click', (event) => runs.get(key)?.(event));
    button.type = 'button';
    button.setAttribute('aria-label', label);
    put(button, box);
    return button;
  };
  /** From one place lines lead several ways, and nothing in the drawing tells which: whoever tries it says it. */
  const ask = (at: ThingId, ways: readonly Doing[]): void => {
    const box = spotNow(at)?.box;
    if (box === undefined) return;
    const { lines } = view().scene;
    const all = ways.map((doing) => {
      const line = doing.does.flatMap((one) => ('go' in one ? [one.go.line] : []))[0];
      const { when } = saidBy(lines.get(sure(ThingId, line ?? ''))?.line.text ?? []);
      return { label: when || doing.label, take: () => tools.act(doing) };
    });
    askWay(frame, { ways: all, box, back: elements.get(at) });
  };
  type Place = { key: string; id: ThingId; label: string; press: (event: MouseEvent) => void };
  /** What can be pressed, and the shapes that the pointer does something else to. */
  const placesOf = (): Place[] => {
    const { prototype, doings } = view();
    const own = doings(id).filter(({ at }) => at !== id);
    const pressed = own.filter(({ trigger }) => trigger === undefined);
    const leading = new Set(pressed.map(({ at }) => at));
    const turns = [id, ...prototype.inside(id)].flatMap((one): Place[] => {
      // A line that begins there goes before
      const label = leading.has(one) ? undefined : pressLabel(one);
      const press = (): void => tools.press(one);
      return label === undefined ? [] : [{ key: `turn ${one}`, id: one, label, press }];
    });
    const running = prototype.inside(id).flatMap((one): Place[] => {
      if (leading.has(one) || films.isPaused(one) === undefined) return [];
      const label = nameOf(view().scene, one) || PLAY;
      return [{ key: `film ${one}`, id: one, label, press: () => films.toggle(one) }];
    });
    const taken = new Set([...leading, ...[...turns, ...running].map((turn) => turn.id)]);
    const others = own.flatMap((doing): Place[] => {
      const { at, trigger, label } = doing;
      if (taken.has(at) || isUnheld(trigger)) return [];
      taken.add(at);
      // The keys and a finger have no other way
      const press = (event: MouseEvent): void => {
        const isTouch = 'pointerType' in event && event.pointerType === 'touch';
        if (event.detail === 0 || isTouch) tools.act(doing);
      };
      return [{ key: `place ${at}`, id: at, label, press }];
    });
    const presses = [...Map.groupBy(pressed, ({ at }) => at)].flatMap(([at, ways]): Place[] => {
      const [doing] = ways;
      if (doing === undefined) return [];
      const press = (): void => {
        if (ways.length === 1) tools.act(doing);
        else ask(at, ways);
      };
      const label = ways.length === 1 ? doing.label : nameOf(view().scene, at) || doing.label;
      return [{ key: doing.key, id: at, label, press }];
    });
    return [...turns, ...running, ...others, ...presses];
  };
  const draw = (): void => {
    const { still, prototype, doings } = view();
    const inside = [...(real === undefined ? [id] : []), ...prototype.inside(id)];
    const laid = areas.lay(still, inside);
    // The videos have to be there for their buttons
    picture();
    const dragged = new Set(
      doings(id).flatMap(({ at, trigger }) => (trigger?.on === 'drag' ? [at] : [])),
    );
    const all = placesOf().flatMap(({ key, id: one, label, press }) => {
      const spot = spotNow(one);
      if (spot === undefined) return [];
      const place = placed(key, { label, spot }, press);
      place.style.visibility = spot.isSeen ? '' : 'hidden';
      place.toggleAttribute('data-turns', key.startsWith('turn ') || key.startsWith('film '));
      place.toggleAttribute('data-paused', key.startsWith('film ') && films.isPaused(one) === true);
      // A finger would scroll the page instead
      place.style.touchAction = dragged.has(one) ? 'none' : '';
      return [{ ...spot, key, id: one, place }];
    });
    frame.style.touchAction = dragged.has(id) ? 'none' : '';
    const next = new Map(all.map(({ key, place }) => [key, place]));
    elements = new Map(all.map(({ id: one, place }) => [one, place]));
    standing = all;
    // The smaller one lies on the larger one, whichever comes first in the drawing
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
    if (focused !== undefined) (next.get(focused) ?? frame).focus({ preventScroll: true });
  };
  const move = (): void => {
    picture();
    standing.forEach(({ id: one, place }) => {
      const spot = spotNow(one);
      if (spot === undefined) return;
      place.style.visibility = spot.isSeen ? '' : 'hidden';
      put(place, spot.box);
    });
  };
  draw();
  return {
    id,
    frame,
    draw,
    move,
    isReal: real !== undefined,
    direct(act) {
      films.direct(act);
    },
    scrolledBy: (one) => areas.scrolledBy(one),
    elementOf: (one) => (one === id ? frame : elements.get(one)),
    reveal(one, isCalm) {
      areas.reveal(view().scene, one, isCalm);
    },
    boxIn: (scene, one) => scrolledScreen(scene, id, (each) => areas.scrolledBy(each)).seenBox(one),
  };
}
