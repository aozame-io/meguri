/** Goes through the screens of a drawing one by one, as a reader of the finished app would. */
import { holds } from '../canvas/geometry';
import { boundsOf } from '../draw/scene';
import { measureOn, measuring } from '../draw/text';
import { visitFrom } from '../editor/links';
import type { Screens } from '../editor/screens';
import type { Diagram, Page } from '../model';
import type { Passage } from '../passage';
import { createCues, type Lasting } from './cues';
import type { Doing } from './doings';
import { createLayer } from './layer';
import { nameOf, type Move } from './moves';
import { isStill, pass } from './passing';
import { placeAll, type Shown, type Step } from './placing';
import { turningOf } from './turning';
import { createViews } from './views';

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
  /** Opens the link of a shape that is pressed. Left out, it opens in a new tab. */
  readonly visit?: ((address: string) => void) | undefined;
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

/** What moves on the way to the next screens. */
type Following = {
  /** How the screen came that goes away now. */
  readonly undone?: Passage | undefined;
  /** One comes in the place of the one that lies on top. */
  readonly swap?: Passage | undefined;
};
/** What is seen of the way: the last screen, and those that it and others are laid over. */
const seenOf = (way: readonly Step[]): readonly Step[] =>
  way.slice(
    Math.max(
      0,
      way.findLastIndex(({ by }) => by?.as !== 'over'),
    ),
  );

const partsOf = (some: readonly Shown[]): HTMLElement[] =>
  some.flatMap(({ frame, shade }) => (shade === undefined ? [frame] : [shade, frame]));

/** Fills `host`, which the page gives a size. */
export function createPlayer(host: HTMLElement, options: PlayerOptions): Player {
  const page = host.ownerDocument;
  const measure = measureOn(options.page, measuring(page));
  const turning = turningOf(options.diagram ?? { pages: [options.page] }, options.page, measure);
  const views = createViews(measure, options.scenario);
  let view = views.viewOf(turning.page(), turning.living());
  const stand = page.createElement('div');
  stand.className = 'meguri-player';
  host.append(stand);
  const first = view.prototype.start(options.start);
  let way: readonly Step[] =
    first === undefined ? [] : [{ id: first, by: undefined, at: undefined }];
  /** From the back to the front. */
  let layers: readonly Shown[] = [];
  let endPassing: (() => void) | undefined;
  let isPassing = false;
  const visit = options.visit ?? visitFrom(page);

  const fit = (): void => {
    placeAll(host, view.scene, layers);
  };
  const back = (): void => {
    if (way.length > 1) follow(way.slice(0, -1), { undone: way.at(-1)?.by });
  };
  /** Gives the step that it made, unless it led back or stayed. */
  const lead = ({ to, passage, at }: Move, isAsked: boolean): Step | undefined => {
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
  const go = (move: Move): void => {
    lead(move, true);
  };
  /** What began with the pointer over it or pressed can be ended again. */
  const act = ({ does, trigger }: Doing): Lasting | undefined => {
    if ('visit' in does) visit(does.visit);
    else if ('back' in does) back();
    else {
      // Nobody may be there who asked for it: the focus is not taken from elsewhere
      const step = lead(does.go, trigger?.on !== 'wait' && trigger?.on !== 'hover');
      if (step === undefined) return undefined;
      const end = (): void => {
        if (way.at(-1) === step) back();
      };
      return { end, element: layers.at(-1)?.frame };
    }
    return undefined;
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
    const still = views.drawn(turning.still());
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
      act(doing) {
        act(doing);
      },
    });
    layer.frame.addEventListener('pointermove', point);
    // A real screen may keep the moves for itself
    layer.frame.addEventListener('pointerover', point);
    layer.frame.addEventListener('pointerleave', leave);
    if (step.by?.as !== 'over') return { ...layer, step };
    const shade = page.createElement('div');
    shade.className = 'meguri-play-shade';
    const { shade: color = '' } = step.by;
    shade.style.background = color === 'none' ? 'transparent' : color;
    // As beside a menu; the window has a button for it too
    if (step.by.keeps !== true) shade.addEventListener('click', back);
    return { ...layer, step, shade };
  };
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
        come: come.map(({ frame }) => frame),
        gone: gone.map(({ frame }) => frame),
        shades:
          swap === undefined ? (isBack ? gone : come).flatMap(({ shade }) => shade ?? []) : [],
      },
      clear,
    );
  };
  const refresh = (): void => {
    view = views.viewOf(turning.page(), turning.living(), view.scene);
  };
  /** Takes the page as it is after something on it became another variant. */
  const redraw = (): void => {
    refresh();
    layers.forEach(({ draw }) => {
      draw();
    });
    fit();
  };
  function follow(next: readonly Step[], how: Following & { isAsked?: boolean } = {}): void {
    const { isAsked = true } = how;
    const hadFocus = stand.contains(page.activeElement);
    way = next;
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
      cues.destroy();
      resize.disconnect();
      stand.remove();
    },
  };
}
