import { fitted } from '../canvas/view';
/** Shows the pages of a drawing one at a time, each as large as there is room, for others to look at. */
import type { Formulas } from '../draw/formulas';
import type { Screens } from '../editor/screens';
import { createStage, type Stage } from '../editor/stage';
import type { StageOptions } from '../editor/stageOptions';
import type { Diagram } from '../model';

export type PresenterOptions = {
  readonly diagram: Diagram;
  /** The id of the page to begin with. Left out, the first. */
  readonly page?: string | undefined;
  readonly screens?: Screens | undefined;
  /** What paints it, as in the options of the editor. */
  readonly paints?: StageOptions['paints'];
  readonly formulas?: Formulas | undefined;
  /** Whether the paper stays white in the dark theme. */
  readonly whitePaper?: boolean | undefined;
  /** What is around `host`: the keys work with the focus on a button in it too. Left out, only `host`. */
  readonly whole?: HTMLElement | undefined;
  /** Another page is shown, or another thing is chosen with the keyboard. */
  readonly onChange?: () => void;
};
export type Presenter = {
  /** The page that is shown, counted from 0. */
  readonly at: () => number;
  readonly go: (page: number) => void;
  /** The page after it, or before it. Nothing happens at the end. */
  readonly step: (by: 1 | -1) => void;
  /** The drawing on the screen. */
  readonly stage: Stage;
  readonly destroy: () => void;
};

/** A small drawing is made larger, though not so much that a single shape fills the wall. */
const LARGEST = 3;
const ONWARD = new Set(['ArrowRight', 'ArrowDown', 'PageDown']);
const BACK = new Set(['ArrowLeft', 'ArrowUp', 'PageUp']);

/** Fills `host`, which the page gives a size. */
export function createPresenter(host: HTMLElement, options: PresenterOptions): Presenter {
  const { diagram, page, screens, formulas, whitePaper = false, whole = host, onChange } = options;
  const pages = diagram.pages.map((one) => ({ ...one, grid: false }));
  let told: readonly unknown[] = [];
  const stage = createStage(host, {
    diagram: { ...diagram, pages },
    fixed: true,
    paints: options.paints,
    ...(screens === undefined ? {} : { screens }),
    onState() {
      const next = [editor.page().id, editor.selection()];
      if (next.every((value, i) => value === told[i])) return;
      // A link leads to another page too
      const isOther = next[0] !== told[0];
      told = next;
      if (isOther) fit();
      onChange?.();
    },
  });
  const { editor } = stage;
  host.dataset['presents'] = '';
  editor.set({ whitePaper });
  if (formulas !== undefined) editor.setFormulas(formulas);
  function fit(): void {
    const box = editor.bounds();
    const size = { width: host.clientWidth, height: host.clientHeight };
    if (box !== undefined && size.width > 0) editor.set({ view: fitted(box, size, 32, LARGEST) });
  }
  const at = (): number => pages.findIndex(({ id }) => id === editor.page().id);
  const go = (to: number): void => {
    const next = pages[to];
    if (next === undefined || to === at()) return;
    editor.showPage(next.id);
    fit();
  };
  const step = (by: 1 | -1): void => go(at() + by);

  const press = ({ key, shiftKey, target }: KeyboardEvent): boolean => {
    if (ONWARD.has(key)) step(1);
    else if (BACK.has(key)) step(-1);
    else if (key === ' ' && target === host) step(shiftKey ? -1 : 1);
    else if (key === 'Home') go(0);
    else if (key === 'End') go(pages.length - 1);
    else return false;
    return true;
  };
  const stop = new AbortController();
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
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  if (page !== undefined && pages.some(({ id }) => id === page)) editor.showPage(page);
  fit();
  stage.appear();

  return {
    at,
    go,
    step,
    stage,
    destroy() {
      stop.abort();
      resize.disconnect();
      stage.destroy();
      delete host.dataset['presents'];
    },
  };
}
