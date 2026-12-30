/** Goes through the screens of a drawing one by one, as a reader of the finished app would. */
import { NO_THING, type ThingId } from '../brands';
import { measureOn, measuring } from '../draw/text';
import { visitFrom } from '../editor/links';
import type { Passage } from '../passage';
import { createCues, type Lasting } from './cues';
import type { Doing } from './doings';
import { making } from './making';
import { morphOn } from './morphing';
import { createMotions } from './motions';
import { nameOf, type Move } from './moves';
import { isStill, pass } from './passing';
import { partsOf, placeAll, seenOf, type Shown, type Step } from './placing';
import type { Player, PlayerOptions } from './playerOptions';
import { turningOf } from './turning';
import { livingUnder } from './under';
import { withSetting } from './values';
import { createViews } from './views';

export type { Player, PlayerOptions } from './playerOptions';
/** What moves on the way to the next screens. */
type Following = {
  /** How the screen came that goes away now. */
  readonly undone?: Passage | undefined;
  /** One comes in the place of the one that lies on top. */
  readonly swap?: Passage | undefined;
};
/** With these a screen may come though nobody asked for one. */
const COMES_ALONG = new Set<string | undefined>(['wait', 'hover', 'moment', 'end']);
/** Fills `host`, which the page gives a size. */
export function createPlayer(host: HTMLElement, options: PlayerOptions): Player {
  const page = host.ownerDocument;
  const measure = measureOn(options.page, measuring(page));
  const turning = turningOf(options.diagram ?? { pages: [options.page] }, options.page, measure);
  const views = createViews(measure, options.scenario);
  const seen = () => ({
    page: turning.page(),
    styles: turning.styles(),
    living: turning.living(),
  });
  let view = views.viewOf(seen());
  const stand = page.createElement('div');
  stand.className = 'meguri-player';
  host.append(stand);
  const first = view.prototype.start(options.start);
  let way: readonly Step[] =
    first === undefined ? [] : [{ id: first, by: undefined, at: undefined }];
  /** All the screens that were seen, the last one at the end. */
  let visited: readonly ThingId[] = first === undefined ? [] : [first];
  /** From the back to the front. */
  let layers: readonly Shown[] = [];
  let endPassing: (() => void) | undefined;
  const motions = createMotions(page.defaultView, {
    page: turning.page,
    screens: () => layers,
    inside: (id) => view.prototype.inside(id),
    draw: () => moveAll(),
  });
  const moveAll = (): void => {
    view = views.movedTo(view, motions.moved());
    layers.forEach(({ move }) => {
      move();
    });
  };
  let isPassing = false;
  const visit = options.visit ?? visitFrom(page);

  const fit = (): void => {
    placeAll(host, { scene: view.scene, layers, fills: options.fills?.() === true });
  };
  const back = (): void => {
    if (way.length > 1) follow(way.slice(0, -1), { undone: way.at(-1)?.by });
  };
  /** Gives the step that it made, unless it led back or stayed. */
  const lead = (move: Move, isAsked: boolean): Step | undefined => {
    const { passage, at, among } = move;
    const to = visited.findLast((id) => among?.includes(id) === true) ?? move.to;
    const [front, last] = [layers.at(-1), way.at(-1)];
    if (passage?.as === 'scroll') {
      front?.reveal(to, passage.time === 0 || isStill(page.defaultView));
      return undefined;
    }
    // From a dialog to the screen behind it is the way back
    const behind = layers.findLastIndex((layer, i) => layer.id === to && i < layers.length - 1);
    if (behind !== -1) {
      follow(way.slice(0, way.length - (layers.length - 1 - behind)), {
        undone: last?.by,
        isAsked,
      });
      return undefined;
    }
    const isSwap = passage?.as === 'swap' && last?.by?.as === 'over';
    const step = isSwap ? { ...last, id: to } : { id: to, by: passage, at };
    follow([...(isSwap ? way.slice(0, -1) : way), step], {
      swap: isSwap ? passage : undefined,
      isAsked,
    });
    return step;
  };
  /** What began with the pointer over it or pressed can be ended again. */
  const act = ({ does, trigger }: Doing): Lasting | undefined => {
    const styles = does.reduce(
      (now, one) => ('set' in one ? withSetting(now, one.set) : now),
      turning.styles(),
    );
    if (turning.restyle(styles)) {
      redraw();
      cues.refresh();
      options.onChange?.();
    }
    does.forEach((one) => {
      if ('visit' in one) visit(one.visit);
      if ('film' in one) layers.at(-1)?.direct(one.film);
    });
    const move = does.flatMap((one) => ('go' in one ? [one.go] : []))[0];
    if (move === undefined) {
      if (does.some((one) => 'back' in one)) back();
      return undefined;
    }
    // Nobody may be there who asked for it: the focus is not taken from elsewhere
    const step = lead(move, !COMES_ALONG.has(trigger?.on));
    if (step === undefined) return undefined;
    const end = (): void => {
      if (way.at(-1) === step) back();
    };
    return { end, element: layers.at(-1)?.frame };
  };
  const press = (id: ThingId): void => {
    if (!turning.press(id)) return;
    redraw();
    options.onChange?.();
  };
  const point = (event: PointerEvent): void => {
    // A finger is over nothing before it presses
    if (
      event.pointerType !== 'touch' &&
      turning.hover(livingUnder(event, layers.at(-1), view, views.drawn(turning.still())))
    )
      redraw();
  };
  const leave = (): void => {
    if (turning.hover(undefined)) redraw();
  };
  const made = making(page, {
    view: () => view,
    screens: options.screens,
    pressLabel: (id) => turning.pressLabel(id),
    press,
    act(doing) {
      act(doing);
    },
    point,
    leave,
    back,
  });
  /** Shows the end of the way. */
  const show = ({ undone, swap }: Following = {}): void => {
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
    motions.look();
    // They begin elsewhere than they are drawn
    if (motions.moved() !== view.scene.page) moveAll();
    const next = partsOf(come);
    // Going back, what goes away lies in front
    if (undone === undefined) stand.append(...next);
    else (partsOf(kept).at(-1) ?? stand)[kept.length === 0 ? 'prepend' : 'after'](...next);
    [...layers, ...gone].forEach(({ frame }) => {
      frame.toggleAttribute('inert', frame !== layers.at(-1)?.frame);
    });
    fit();
    const passage =
      undone ?? swap ?? (gone.length > 0 || kept.length > 0 ? way.at(-1)?.by : undefined);
    const clear = (): void => {
      partsOf(gone).forEach((old) => {
        old.remove();
      });
      isPassing = false;
      motions.begin();
    };
    cues.changed();
    if (passage === undefined) {
      clear();
      return;
    }
    const isBack = undone !== undefined;
    isPassing = true;
    // The one of the new screen is there at once: two would be darker
    if (swap !== undefined) gone.forEach(({ shade }) => shade?.remove());
    endPassing = pass(
      {
        host,
        passage,
        isBack,
        morph: morphOn(stand, passage, { ...view, gone, come, measure }),
        come: come.map(({ frame }) => frame),
        gone: gone.map(({ frame }) => frame),
        shades:
          swap === undefined ? (isBack ? gone : come).flatMap(({ shade }) => shade ?? []) : [],
      },
      clear,
    );
  };
  const refresh = (): void => {
    view = views.movedTo(views.viewOf(seen(), view.still), motions.moved(), view.scene);
  };
  /** Takes the page as it is after something on it became another variant. */
  const redraw = (): void => {
    refresh();
    motions.look();
    layers.forEach(({ draw }) => {
      draw();
    });
    fit();
    if (!isPassing) motions.begin();
  };
  function follow(next: readonly Step[], how: Following & { isAsked?: boolean } = {}): void {
    const { isAsked = true } = how;
    const hadFocus = stand.contains(page.activeElement);
    way = next;
    const last = next.at(-1)?.id;
    visited = [...visited.filter((id) => id !== last), ...(last === undefined ? [] : [last])];
    turning.hover(undefined);
    refresh();
    show(how);
    if (isAsked || hadFocus) layers.at(-1)?.frame.focus({ preventScroll: true });
    options.onChange?.();
  }
  const cues = createCues(stand, {
    front() {
      const front = layers.at(-1);
      return front && { doings: view.doings(front.id), elementOf: front.elementOf };
    },
    run: act,
    isMoving: () => isPassing,
  });
  const doingsNow = (): readonly Doing[] => view.doings(way.at(-1)?.id ?? NO_THING);
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  show();

  return {
    now() {
      const id = way.at(-1)?.id;
      return id === undefined ? undefined : { id, name: nameOf(view.scene, id) };
    },
    moves: () =>
      doingsNow().flatMap(({ does }) => does.flatMap((one) => ('go' in one ? one.go : []))),
    go(move) {
      const doing = doingsNow().find(({ does }) =>
        does.some((one) => 'go' in one && one.go.line === move.line && one.go.to === move.to),
      );
      if (doing === undefined) lead(move, true);
      else act(doing);
    },
    canGoBack: () => way.length > 1,
    back,
    canRestart: () => way.length > 1 || turning.isChanged(),
    restart() {
      turning.reset();
      visited = [];
      follow(way.slice(0, 1));
    },
    destroy() {
      endPassing?.();
      motions.destroy();
      cues.destroy();
      resize.disconnect();
      stand.remove();
    },
  };
}
