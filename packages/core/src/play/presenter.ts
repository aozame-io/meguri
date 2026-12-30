import { fitted, MAX_SCALE, toScreen } from '../canvas/view';
/**
 * Shows the pages of a drawing one at a time, each as large as there is room, for others to look at. A slide fills the place
 * and nothing beside it is seen, and a click goes on to the next.
 */
import type { Formulas } from '../draw/formulas';
import { thingAt } from '../editor/picking';
import type { Screens } from '../editor/screens';
import { createStage } from '../editor/stage';
import type { Stage } from '../editor/stageOptions';
import { comingOn } from '../entrance';
import type { Diagram } from '../model';
import { slideBox } from '../slide';
import { createTurns } from './entering';
import { firstTime, showing } from './showing';

export type PresenterOptions = {
  readonly diagram: Diagram;
  /** The id of the page to begin with. Left out, the first. */
  readonly page?: string | undefined;
  readonly screens?: Screens | undefined;
  readonly formulas?: Formulas | undefined;
  /** Whether the paper stays white in the dark theme. */
  readonly whitePaper?: boolean | undefined;
  /** What is around `host`: the keys work with the focus on a button in it too. Left out, only `host`. */
  readonly whole?: HTMLElement | undefined;
  /** Another page is shown, more of it or less, or another thing is chosen with the keyboard. */
  readonly onChange?: () => void;
};
export type Presenter = {
  /** The page that is shown, counted from 0. */
  readonly at: () => number;
  /** The pages that follow each other, counted from 0: of a drawing that begins with a slide only the slides. */
  readonly inTurn: readonly number[];
  readonly go: (page: number) => void;
  /** The next things on the slide, or else the page after it; or one step back. Nothing happens at the end. */
  readonly step: (by: 1 | -1) => void;
  /** Whether there is a step to take. */
  readonly canStep: (by: 1 | -1) => boolean;
  /** How many turns of things have come up on the page. */
  readonly came: () => number;
  /** The drawing on the screen. */
  readonly stage: Stage;
  readonly destroy: () => void;
};

/** A small drawing is made larger, though not so much that a single shape fills the wall. */
const LARGEST = 3;
/** A finger that goes this far to the side turns the slide, in pixels. */
const SWIPE = 40;
const ONWARD = new Set(['ArrowRight', 'ArrowDown', 'PageDown']);
const BACK = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);

/** Fills `host`, which the page gives a size. */
export function createPresenter(host: HTMLElement, options: PresenterOptions): Presenter {
  const { diagram, page, screens, formulas, whitePaper = false, whole = host, onChange } = options;
  const pages = diagram.pages.map((one) => ({ ...one, grid: false }));
  let hides = true;
  let told: readonly unknown[] = [];
  const stage = createStage(host, {
    diagram: { ...diagram, pages },
    fixed: true,
    // Also for a page that a link leads to: nothing is seen on it that comes later, not even for a moment
    hidesOn: (next) => (hides ? comingOn(next).keys() : []),
    timeOn: (next) => firstTime(next, host.ownerDocument.defaultView),
    rests: () => slideNow() !== undefined,
    screens: screens ?? (() => undefined),
    films: true,
    onState() {
      cut();
      const next = [editor.page().id, editor.selection()];
      if (next.every((value, i) => value === told[i])) return;
      // A link leads to another page too
      const isOther = next[0] !== told[0];
      told = next;
      if (isOther) {
        fit();
        moving.begin();
        stage.commands.playOpening();
      }
      onChange?.();
    },
  });
  const { editor } = stage;
  const moving = showing(editor, host.ownerDocument.defaultView);
  const turns = createTurns(editor, host.ownerDocument.defaultView);
  editor.set({ whitePaper });
  if (formulas !== undefined) editor.setFormulas(formulas);
  function slideNow() {
    return slideBox(editor.page());
  }
  const room = () => ({ width: host.clientWidth, height: host.clientHeight });
  function fit(): void {
    const box = editor.bounds();
    const isSlide = slideNow() !== undefined;
    if (box === undefined || room().width === 0) return;
    const [gap, most] = isSlide ? [0, MAX_SCALE] : [32, LARGEST];
    editor.set({ view: fitted(box, room(), gap, most) });
  }
  /** What lies beside a slide is not for others. */
  function cut(): void {
    const slide = slideNow();
    host.dataset['presents'] = slide === undefined ? 'page' : 'slide';
    if (slide === undefined) {
      host.style.clipPath = '';
      return;
    }
    const { view } = editor.state();
    const { width, height } = room();
    const [from, to] = [slide, { x: slide.width, y: slide.height }].map((at) => toScreen(view, at));
    if (from === undefined || to === undefined) return;
    const sides = [from.y, width - to.x, height - to.y, from.x];
    host.style.clipPath = `inset(${sides.map((side) => `${Math.max(0, side).toFixed(2)}px`).join(' ')})`;
  }
  const at = (): number => pages.findIndex(({ id }) => id === editor.page().id);
  /** `isWhole`: with all on it that comes up there. */
  const show = (to: number, isWhole: boolean): void => {
    const next = pages[to];
    if (next === undefined || to === at()) return;
    hides = !isWhole;
    editor.showPage(next.id);
    hides = true;
    turns.begin(isWhole);
    host.toggleAttribute('data-tabbed', false);
    fit();
  };
  const go = (to: number): void => show(to, false);
  /** Of a talk only the slides follow each other: the diagrams that they show are pages of the same drawing. */
  const isTalk = (pages.find(({ id }) => id === page) ?? pages[0])?.slide !== undefined;
  const inTurn = pages.flatMap(({ slide }, i) => (isTalk && slide === undefined ? [] : [i]));
  const beside = (by: 1 | -1): number | undefined =>
    by === 1 ? inTurn.find((i) => i > at()) : inTurn.findLast((i) => i < at());
  const canStep = (by: 1 | -1): boolean =>
    beside(by) !== undefined || (by === 1 ? turns.done() < turns.all() : turns.done() > 0);
  const step = (by: 1 | -1): void => {
    if (turns.step(by)) {
      onChange?.();
      return;
    }
    show(beside(by) ?? -1, by === -1);
  };

  /** A slide on which nothing is chosen: a press on a key or on it is for the next one. */
  const isPlain = (): boolean => slideNow() !== undefined && editor.selection().length === 0;
  /** With a link on the slide, Enter is what chooses it. */
  const isLeading = (): boolean =>
    editor.page().things.some(({ id }) => stage.commands.hasLink(id));
  const press = ({ key, shiftKey, target }: KeyboardEvent): boolean => {
    if (ONWARD.has(key)) step(1);
    else if (BACK.has(key)) step(-1);
    else if (key === ' ' && target === host) step(shiftKey ? -1 : 1);
    else if (key === 'Enter' && target === host && isPlain() && !isLeading()) step(1);
    else if (key === 'Home') go(inTurn[0] ?? 0);
    else if (key === 'End') go(inTurn.at(-1) ?? 0);
    else return false;
    return true;
  };
  const stop = new AbortController();
  // A line around a slide is only for who looks for the focus
  host.ownerDocument.addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Tab') host.toggleAttribute('data-tabbed', true);
    },
    { capture: true, signal: stop.signal },
  );
  whole.addEventListener(
    'keydown',
    (event) => {
      const { target } = event;
      // A real screen keeps its keys, and a button the one that presses it
      const isButton = target instanceof Element && target.closest('button') !== null;
      const isOnScreen = target !== host && target instanceof Node && host.contains(target);
      if (isOnScreen || (target !== host && !isButton)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (press(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.key === 'Escape') {
        // It closes the window at once, and does not first take the mark away
        event.stopImmediatePropagation();
      }
    },
    { capture: true, signal: stop.signal },
  );
  /** Where the pointer came down, unless that was on a link or a real screen. The click is then told of the whole place. */
  let down: { readonly x: number; readonly y: number } | undefined;
  host.addEventListener(
    'pointerdown',
    ({ target, clientX, clientY, button, isPrimary }) => {
      const id = thingAt(target);
      const isOnScreen = target instanceof Element && target.closest('.meguri-screen') !== null;
      const isFree = !isOnScreen && (id === undefined || !stage.commands.hasLink(id));
      const counts = isFree && isPrimary && button === 0 && slideNow() !== undefined;
      down = counts ? { x: clientX, y: clientY } : undefined;
    },
    { capture: true, signal: stop.signal },
  );
  host.addEventListener(
    'pointerup',
    ({ clientX, clientY, pointerType }) => {
      const from = down;
      down = undefined;
      if (from === undefined) return;
      const [across, along] = [clientX - from.x, clientY - from.y];
      const isSwipe = Math.abs(across) > SWIPE && Math.abs(across) > Math.abs(along);
      if (pointerType === 'touch' && isSwipe) step(across < 0 ? 1 : -1);
      else if (Math.hypot(across, along) < SWIPE) step(1);
    },
    { signal: stop.signal },
  );
  host.addEventListener(
    'pointercancel',
    () => {
      down = undefined;
    },
    { signal: stop.signal },
  );
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  if (page !== undefined && pages.some(({ id }) => id === page)) editor.showPage(page);
  turns.begin(false);
  fit();
  moving.begin();
  stage.appear();
  stage.commands.playOpening();

  return {
    at,
    inTurn,
    go,
    step,
    canStep,
    came: turns.done,
    stage,
    destroy() {
      stop.abort();
      resize.disconnect();
      turns.destroy();
      moving.destroy();
      stage.destroy();
      delete host.dataset['presents'];
      host.toggleAttribute('data-tabbed', false);
      host.style.clipPath = '';
    },
  };
}
