/**
 * Pages that are drawn already, to be looked at: moved, zoomed, searched, and followed from link to link. It knows nothing of
 * how a drawing is made, so that a file with it stays small. A page is a `section` with one SVG in it, whose things have
 * their ids as `data-thing`.
 */
import { grow, type Box, type ScreenPoint } from '../canvas/geometry';
import { holdGestures, type Pressed } from '../canvas/gestures';
import {
  fitted,
  holding,
  MAX_SCALE,
  nextStep,
  pushed,
  reveal,
  toSheet,
  zoomedAt,
  type View,
} from '../canvas/view';

/** A frame around a thing. `kind` is for the style sheet to color it by. */
type Framed = Place & { readonly kind: string };
export type ViewerOptions = {
  /** Another page, another part of it, or another thing is seen. */
  readonly onChange?: () => void;
  /** Whether a press chooses what it is on. */
  readonly chooses?: boolean;
};
export type Viewer = {
  /** The page that is seen, from 0. */
  readonly at: () => number;
  readonly view: () => View;
  readonly setView: (view: View) => void;
  readonly show: (page: number) => void;
  readonly fit: () => void;
  readonly zoom: (by: 1 | -1) => void;
  readonly zoomTo: (scale: number) => void;
  /** The things with these words in them, on all pages. */
  readonly found: (words: string) => readonly Place[];
  /** Brings a thing into sight, and frames it. */
  readonly goTo: (place: Place | undefined) => void;
  readonly chosen: () => Place | undefined;
  /** Frames that stay. */
  readonly frame: (frames: readonly Framed[]) => void;
};
type Place = { readonly page: number; readonly id: string };

const SVG = 'http://www.w3.org/2000/svg';
/** The room around a thing in its frame, in pixels of the screen. */
const ROOM = 4;
/** A press of an arrow key goes so far, in pixels. */
const STEP = 60;
/** A small drawing is not made larger than it is. */
const LARGEST = 1;

/** Without case, width and spaces: a text that is broken into lines has none between them. */
const folded = (text: string): string =>
  text.normalize('NFKC').toLowerCase().replaceAll(/\s+/gu, '');
/** What is written on a thing, without what only comes up over it. */
const textOf = (thing: Element): string =>
  Array.from(thing.querySelectorAll('text'), (one) => one.textContent).join('');
const idOf = (thing: Element): string =>
  (thing instanceof SVGElement ? thing.dataset['thing'] : undefined) ?? '';
const onScreen = (x: number, y: number): ScreenPoint => ({ x, y });
const boxOf = (svg: SVGSVGElement): Box => {
  const { x, y, width, height } = svg.viewBox.baseVal;
  return { x, y, width, height };
};

type Sheet = {
  readonly section: HTMLElement;
  readonly svg: SVGSVGElement;
  /** It fills the window, and a press goes on to the next. */
  readonly isSlide: boolean;
  /** All that is drawn on it. */
  readonly bounds: Box;
  /** What part of it was seen last. Left out, it is seen as a whole, however large the window becomes. */
  view: View | undefined;
};

const thingOn = ({ svg }: Sheet, id: string): Element | null =>
  svg.querySelector(`[data-thing="${CSS.escape(id)}"]`);

/** Shows the sections in `host` one at a time, and fills it with them. */
export function createViewer(host: HTMLElement, options: ViewerOptions = {}): Viewer {
  const sheets = Array.from(host.querySelectorAll('section'), (section): Sheet[] => {
    const svg = section.querySelector('svg');
    return svg === null
      ? []
      : [
          {
            section,
            svg,
            isSlide: 'slide' in section.dataset,
            bounds: boxOf(svg),
            view: undefined,
          },
        ];
  }).flat();
  const [first] = sheets;
  if (first === undefined) throw new Error('there is no page to look at');
  let sheet = first;
  let chosen: Place | undefined;
  let frames: readonly Framed[] = [];
  let isPrinting = false;

  const screen = () => ({ width: host.clientWidth, height: host.clientHeight });
  const whole = (): View =>
    sheet.isSlide
      ? fitted(sheet.bounds, screen(), 0, MAX_SCALE)
      : fitted(sheet.bounds, screen(), 16, LARGEST);
  const viewNow = (): View => sheet.view ?? whole();
  /** Where it is on the sheet, whatever turns or moves it there. */
  const placed = (thing: Element): Box => {
    const [box, around] = [thing.getBoundingClientRect(), host.getBoundingClientRect()];
    const { scale } = viewNow();
    const corner = toSheet(viewNow(), onScreen(box.left - around.left, box.top - around.top));
    return { ...corner, width: box.width / scale, height: box.height / scale };
  };
  const drawFrames = (): void => {
    sheet.svg.querySelector(':scope > .frames')?.remove();
    const all = [
      ...frames,
      ...(chosen === undefined ? [] : [{ ...chosen, kind: 'chosen' }]),
    ].flatMap(({ page, id, kind }) => {
      const thing = sheets[page] === sheet ? thingOn(sheet, id) : null;
      if (thing === null) return [];
      const { x, y, width, height } = grow(placed(thing), ROOM / viewNow().scale);
      const frame = document.createElementNS(SVG, 'rect');
      Object.entries({ x, y, width, height, class: kind }).forEach(([name, value]) => {
        frame.setAttribute(name, String(value));
      });
      return [frame];
    });
    if (all.length === 0) return;
    const group = document.createElementNS(SVG, 'g');
    group.setAttribute('class', 'frames');
    group.append(...all);
    sheet.svg.append(group);
  };
  const draw = (): void => {
    if (isPrinting) return;
    const { x, y, scale } = viewNow();
    const { width, height } = screen();
    // A window that is not laid out yet has no size
    if (width === 0 || height === 0) return;
    sheet.svg.setAttribute('viewBox', [x, y, width / scale, height / scale].map(String).join(' '));
    drawFrames();
    options.onChange?.();
  };
  const setView = (view: View): void => {
    sheet.view = holding(view, sheet.bounds, screen());
    draw();
  };
  const show = (page: number): void => {
    const next = sheets[page];
    if (next === undefined) return;
    if (next !== sheet) chosen = undefined;
    sheet = next;
    sheets.forEach(({ section }) => {
      section.hidden = section !== sheet.section;
    });
    draw();
  };
  const fit = (): void => {
    sheet.view = undefined;
    draw();
  };
  const zoomTo = (scale: number): void => {
    const { width, height } = screen();
    setView(zoomedAt(viewNow(), onScreen(width / 2, height / 2), scale));
  };
  const goTo = (place: Place | undefined): void => {
    if (place !== undefined) show(place.page);
    chosen = place;
    const thing = place && thingOn(sheet, place.id);
    if (thing) sheet.view = reveal(viewNow(), placed(thing), screen());
    draw();
  };

  /** After a slide comes the next slide: the diagrams that a talk shows are pages of the same drawing. */
  const step = (by: 1 | -1): void => {
    const others = sheets.filter((one) => one === sheet || !sheet.isSlide || one.isSlide);
    const next = others[others.indexOf(sheet) + by];
    if (next !== undefined) show(sheets.indexOf(next));
  };
  /** A press on a link follows it. The canvas holds the pointer, so the browser does not see it as one on the link. */
  const follow = (link: Element): void => {
    const address = link.getAttribute('href') ?? '';
    if (address.startsWith('#'))
      show(sheets.findIndex(({ section }) => `#${section.id}` === address));
    else if (/^(?:https?|mailto):/iu.test(address)) open(address, '_blank', 'noopener,noreferrer');
  };
  const tapped = ({ target }: Pressed): void => {
    if (!(target instanceof Element)) return;
    const link = target.closest('a');
    if (link !== null) follow(link);
    else if (options.chooses === true) {
      const thing = target.closest('[data-thing]');
      chosen = thing === null ? undefined : { page: sheets.indexOf(sheet), id: idOf(thing) };
      draw();
    } else if (sheet.isSlide) step(1);
  };
  holdGestures(host, {
    view: viewNow,
    setView,
    press(at) {
      host.focus({ preventScroll: true });
      return { pan: true, tap: () => tapped(at) };
    },
    hover: () => undefined,
  });
  host.addEventListener('click', (event) => {
    // Followed above. The keyboard has no `detail`
    if (event.detail > 0) event.preventDefault();
  });
  const push = (x: number, y: number): void => setView(pushed(viewNow(), onScreen(-x, -y)));
  const KEYS: Readonly<Record<string, (() => void) | undefined>> = {
    ArrowLeft: () => push(-STEP, 0),
    ArrowRight: () => push(STEP, 0),
    ArrowUp: () => push(0, -STEP),
    ArrowDown: () => push(0, STEP),
    '+': () => zoomTo(nextStep(viewNow().scale, 1)),
    '=': () => zoomTo(nextStep(viewNow().scale, 1)),
    '-': () => zoomTo(nextStep(viewNow().scale, -1)),
    '0': fit,
    PageDown: () => step(1),
    PageUp: () => step(-1),
  };
  /** A slide as a whole has nowhere to be moved to: these go to the next one, as those who present are used to. */
  const TURNS: typeof KEYS = {
    ArrowLeft: () => step(-1),
    ArrowUp: () => step(-1),
    ArrowRight: () => step(1),
    ArrowDown: () => step(1),
    ' ': () => step(1),
  };
  host.addEventListener('keydown', (event) => {
    const turns = sheet.isSlide && sheet.view === undefined ? TURNS[event.key] : undefined;
    const does = turns ?? KEYS[event.key];
    if (does === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    does();
  });
  // The part that was in the middle stays there
  let size = screen();
  new ResizeObserver(() => {
    const now = screen();
    const by = { x: now.width - size.width, y: now.height - size.height };
    size = now;
    if (sheet.view !== undefined) sheet.view = pushed(sheet.view, onScreen(by.x / 2, by.y / 2));
    draw();
  }).observe(host);
  // On paper each page is there as a whole, below the one before
  addEventListener('beforeprint', () => {
    isPrinting = true;
    sheets.forEach(({ section, svg, bounds: { x, y, width, height } }) => {
      section.hidden = false;
      svg.querySelector(':scope > .frames')?.remove();
      svg.setAttribute('viewBox', [x, y, width, height].map(String).join(' '));
    });
  });
  addEventListener('afterprint', () => {
    isPrinting = false;
    show(sheets.indexOf(sheet));
  });

  return {
    at: () => sheets.indexOf(sheet),
    view: viewNow,
    setView,
    show,
    fit,
    zoom: (by) => zoomTo(nextStep(viewNow().scale, by)),
    zoomTo,
    found(words) {
      const wanted = folded(words);
      if (wanted === '') return [];
      return sheets.flatMap(({ svg }, page) =>
        [...svg.querySelectorAll('[data-thing]')].flatMap((thing) =>
          folded(textOf(thing)).includes(wanted) ? [{ page, id: idOf(thing) }] : [],
        ),
      );
    },
    goTo,
    chosen: () => chosen,
    frame(next) {
      frames = next;
      draw();
    },
  };
}
