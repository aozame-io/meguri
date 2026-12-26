/**
 * The drawing on the screen, with everything that a pointer or a key does to it. It keeps its own elements inside
 * the one it is given, and knows no framework; the panels around it talk to `editor` and `commands`. How they lie on each
 * other is in `stage.css`, which the page needs too.
 */
import type { Point } from '../canvas/geometry';
import { holdGestures, watched } from '../canvas/gestures';
import { mark, paint } from '../canvas/marks';
import { toSheet, type Size } from '../canvas/view';
import { paperStyle } from '../draw/dark';
import { measuring } from '../draw/text';
import { holdBringing } from './bringing';
import { createCommands, type Commands, type Stamp } from './commands';
import { croppedIn } from './cropping';
import { holdClicks } from './doubleClick';
import type { DragTools } from './drags';
import { createEditor, type Editor } from './editor';
import { watchFocus } from './focusLine';
import { gridMarks } from './gridMarks';
import { isGrip } from './grips';
import { createRuler } from './inspecting';
import { visitFrom } from './links';
import { createMinimap, type Minimap } from './minimap';
import { overlayOf, type Guides } from './overlay';
import { createPen, type Pen } from './pen';
import { thingAt } from './picking';
import { commenting, createPins, type PinLayer, type PinOptions } from './pins';
import { placing } from './placing';
import { beginPress, hovered } from './pressing';
import { createScreens } from './screens';
import { shapedIn } from './shaping';
import { createSight } from './sight';
import { holdKeys } from './stageKeys';
import { layersOf } from './stageLayers';
import type { StageOptions } from './stageOptions';
import { createTyping, type Typing } from './typing';
import { waitingFor } from './waiting';

export type Stage = {
  readonly editor: Editor;
  readonly commands: Commands;
  /** Shows what is dragged in from outside where it would land; `undefined` when it left again. */
  place: (what: Stamp, at: { clientX: number; clientY: number }, drops: boolean) => void;
  /** Puts the pictures among the files on the page. */
  addPictures: (files: readonly Blob[]) => void;
  /** Draws the small picture of the page there; nowhere with `undefined`. */
  mapOn: (place: HTMLElement | undefined) => void;
  /** Shows these signs of comments; none with `undefined`. */
  pinsOn: (options: PinOptions | undefined) => void;
  /** Lets the pointer and the keys into the real screen of that shape, or into none. `false` when it shows none. */
  enter: (id: string | undefined) => boolean;
  /** Draws from now on: the place for the drawing has the size that it keeps. */
  appear: () => void;
  /** The look of the letters that are chosen in the field for a text, and the place of the buttons for it. */
  letters: Pick<Typing, 'barOn' | 'change'>;
  destroy: () => void;
};

const WORDS = { newText: 'Text', typing: 'Text', naming: 'Name' };
let count = 0;

export function createStage(host: HTMLElement, options: StageOptions): Stage {
  const page = host.ownerDocument;
  const words = () => ({ ...WORDS, ...options.words?.() });
  host.classList.add('meguri-canvas');
  count += 1;
  const gridId = `meguri-grid-${String(count)}`;
  const [paper, over] = layersOf(host);
  /** What takes the pointer and the keys itself: the field for a text, or the screen in use. */
  const isOwn = (target: EventTarget | null): boolean =>
    target instanceof Element &&
    (target.closest('.meguri-field') !== null ||
      screens?.holds(target) === true ||
      pins?.holds(target) === true);
  let guides: Guides = {};
  let touch = false;
  let isDragging = false;
  let hasAppeared = false;
  let frame = 0;
  /** The last press was one of the pen. */
  let isDrawn = false;
  let pressed: { on: string | undefined; isHeld: boolean } = { on: undefined, isHeld: false };
  let map: Minimap | undefined;
  let pins: PinLayer | undefined;

  const sight = createSight();
  const draw = (): void => {
    frame = 0;
    if (!hasAppeared) return;
    const { view, typing, fixed, tool } = editor.state();
    const scene = editor.scene();
    const shown = editor.page();
    const { scale } = view;
    const seen = sight(scene, view, screen());
    const transform = `scale(${String(scale)}) translate(${String(-view.x)} ${String(-view.y)})`;
    paint(
      paper,
      mark('svg', { style: paperStyle(shown) }, [
        ...(shown.grid ? gridMarks(view, shown.gridSize, gridId) : []),
        mark('g', { transform }, seen.marks, 'things'),
      ]),
    );
    paint(
      over,
      mark('svg', {}, [
        overlayOf({
          scene,
          view,
          seen: seen.has,
          // What was undone a moment ago has no frame any more
          selection: editor.selection().filter((id) => scene.family.byId.has(id)),
          guides,
          shaped: shapedIn(editor),
          cropped: croppedIn(editor),
          names: !fixed,
          handles:
            !fixed &&
            !isDragging &&
            typing === undefined &&
            tool !== 'hand' &&
            screens?.used() === undefined,
          touch,
        }),
      ]),
    );
    screens?.draw(scene, view, screen());
    pins?.draw(scene, view);
    field.draw();
    map?.draw();
    Object.assign(host.dataset, editor.signs());
    options.onState?.();
  };
  let typed: string | undefined;
  const held: { pen?: Pen } = {};
  const onDraw = (): void => {
    held.pen?.settle();
    const { typing } = editor.state();
    if (typing !== typed) {
      // At once: the letter that began it is already on its way to the field
      typed = typing;
      page.defaultView?.cancelAnimationFrame(frame);
      draw();
      return;
    }
    frame ||= page.defaultView?.requestAnimationFrame(draw) ?? 0;
  };
  const editor = createEditor(options.diagram, {
    measure: measuring(page),
    onChange: (diagram) => options.onChange?.(diagram),
    onDraw,
  });
  editor.set({ fixed: options.fixed ?? false });
  const screen = (): Size => ({ width: host.clientWidth, height: host.clientHeight });
  const commands = createCommands(editor, {
    screen,
    visit: visitFrom(page),
    newText: () => words().newText,
    lead: options.lead,
  });
  const screens =
    options.screens &&
    createScreens(host, {
      open: options.screens,
      before: over.parentNode === host ? over : undefined,
      onUse: onDraw,
    });
  const field = createTyping(host, editor, {
    className: 'meguri-field',
    label: () => words().typing,
    waitsFor: () => waitingFor(host, editor, isDragging || touch || screens?.used() !== undefined),
    done: () => host.focus({ preventScroll: true }),
    next: (id, by) => {
      commands.typeNext(id, by);
    },
  });
  const tools: DragTools = {
    editor,
    guide(next) {
      guides = next;
      onDraw();
    },
  };

  const stop = new AbortController();
  const { signal } = stop;
  const ruler = createRuler(host, { ...tools, guides: () => guides, signal });
  const pen = createPen(tools);
  held.pen = pen;

  const gestures = holdGestures(host, {
    view: () => editor.state().view,
    setView(view) {
      editor.set({ view });
    },
    leaves: (target) => screens?.holds(target) === true,
    press(at) {
      if (isOwn(at.target)) return undefined;
      ({ touch } = at);
      ruler.clear();
      Object.assign(host.dataset, { pointer: '' });
      host.focus({ preventScroll: true });
      pressed = { on: thingAt(at.target), isHeld: isGrip(at.target) };
      if (editor.state().tool === 'comment')
        return commenting(editor, at, (place) => options.onComment?.(place));
      isDrawn = editor.state().tool === 'pen' && !editor.state().fixed;
      const answer = isDrawn ? pen.press(at) : beginPress(tools, commands, at);
      return answer === undefined || 'pan' in answer
        ? answer
        : watched(answer, (isHeld) => {
            // The handles are away while something is dragged, and back when it ends in any way
            isDragging = isHeld;
            if (!isHeld) onDraw();
          });
    },
    hover(at) {
      ({ touch } = at);
      if (editor.state().tool === 'pen') pen.hover(at);
      else {
        hovered(tools, commands, { at, host, target: guides.target });
        ruler.hover(at);
      }
    },
  });

  const pointOf = (at: { clientX: number; clientY: number }): Point => {
    const box = host.getBoundingClientRect();
    return toSheet(editor.state().view, { x: at.clientX - box.left, y: at.clientY - box.top });
  };
  holdClicks(host, {
    editor,
    commands,
    screens,
    pressed: () => pressed,
    pointOf,
    isOwn,
    isDrawing: () => isDrawn,
    cancel: gestures.cancel,
    naming: () => words().naming,
    onMenu: options.onMenu,
    signal,
  });
  watchFocus(host, onDraw, signal);
  const { whole = null, search } = options;
  holdKeys(host, {
    editor,
    commands,
    pen,
    cancel: () => gestures.cancel(),
    save: () => options.save?.(),
    search,
    screens,
    isOwn,
    whole,
    signal,
  });
  const addPictures = holdBringing(host, {
    tools,
    commands,
    pointOf,
    noPicture: () => options.noPicture?.(),
    whole,
    signal,
  });
  const resize = new ResizeObserver(onDraw);
  resize.observe(host);

  return {
    editor,
    commands,
    place: placing(host, tools, commands, pointOf),
    addPictures,
    mapOn(place) {
      map?.destroy();
      map = place === undefined ? undefined : createMinimap(place, editor, screen);
      onDraw();
    },
    pinsOn(given) {
      pins?.destroy();
      pins = given && createPins(host, given);
      onDraw();
    },
    letters: field,
    enter: (id) => screens?.enter(id) ?? false,
    appear() {
      hasAppeared = true;
      onDraw();
    },
    destroy() {
      stop.abort();
      map?.destroy();
      screens?.destroy();
      gestures.destroy();
      resize.disconnect();
      field.destroy();
      page.defaultView?.cancelAnimationFrame(frame);
      paper.remove();
      over.remove();
    },
  };
}
