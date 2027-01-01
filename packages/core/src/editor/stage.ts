/**
 * The drawing on the screen, with everything that a pointer or a key does to it. It keeps its elements inside the one it is given,
 * and knows no framework; the panels talk to `editor` and `commands`. How they lie on each other is in `stage.css`, which the page needs too.
 */
import type { ThingId } from '../brands';
import { holdGestures, watched } from '../canvas/gestures';
import { mark, paint } from '../canvas/marks';
import { pointOn, type Size } from '../canvas/view';
import { measuring } from '../draw/text';
import { isStill } from '../play/passing';
import { holdBringing } from './bringing';
import { createCommands } from './commands';
import { croppedIn } from './cropping';
import { holdClicks } from './doubleClick';
import { aroundTyping } from './drafts';
import type { DragTools } from './drags';
import { createEditor } from './editor';
import { watchFocus } from './focusLine';
import { isGrip } from './grips';
import { createRuler } from './inspecting';
import { watchKeyboards } from './keyboards';
import { visitFrom } from './links';
import { longPressed } from './longPress';
import { createMinimap, type Minimap } from './minimap';
import { overlayOf, type Guides } from './overlay';
import { createPaper, layerIn } from './paper';
import { createPen, type Pen } from './pen';
import { thingNear } from './picking';
import { commenting, createPins, type PinLayer } from './pins';
import { placing } from './placing';
import { beginPress, hovered } from './pressing';
import { placesOf } from './problemMarks';
import { rulingAt } from './ruling';
import { createScreens } from './screens';
import { holdKeys } from './stageKeys';
import { STAGE_WORDS, type Stage, type StageOptions } from './stageOptions';
import { createTyping } from './typing';
import { hasKeys, waitingFor } from './waiting';

export function createStage(host: HTMLElement, options: StageOptions): Stage {
  const page = host.ownerDocument;
  const words = () => ({ ...STAGE_WORDS, ...options.words?.() });
  host.classList.add('meguri-canvas');
  const [paper, over] = [layerIn(host, 'meguri-paper'), layerIn(host, 'meguri-over')];
  const isOfTables = (): boolean => options.only?.() !== undefined;
  /** What takes the pointer and the keys itself: the field for a text, or the screen in use. */
  const isOwn = (target: EventTarget | null): boolean =>
    target instanceof Element &&
    (target.closest('.meguri-field') !== null ||
      screens?.holds(target) === true ||
      pins?.holds(target) === true);
  let guides: Guides = {};
  let [touch, isDragging, hasAppeared] = [false, false, false];
  let frame = 0;
  let isDrawing = false; // with the pen, by the last press
  let pressed: { on: ThingId | undefined; isHeld: boolean } = { on: undefined, isHeld: false };
  let map: Minimap | undefined;
  let pins: PinLayer | undefined;

  const drawn = createPaper(host, [paper, over], {
    editor: () => editor,
    screen: () => screen(),
    again: () => onDraw(),
  });
  const draw = (): void => {
    frame = 0;
    if (!hasAppeared) return;
    const { view, typing, fixed, tool, glows } = editor.state();
    const scene = editor.scene();
    const seen = drawn.draw();
    const isFree = !fixed && !isDragging && typing === undefined && tool !== 'hand';
    paint(
      over,
      mark('svg', {}, [
        overlayOf({
          scene,
          view,
          glows,
          seen: seen.has,
          // What was undone a moment ago has no frame any more
          selection: editor.selection().filter((id) => scene.family.byId.has(id)),
          guides,
          shaped: commands.shaped(),
          pieced: commands.pieced(),
          blended: commands.blended(),
          cropped: croppedIn(editor),
          names: !fixed,
          prompts: words().prompts,
          problems: fixed ? [] : placesOf(commands.problems()),
          goesOn: commands.goesOn(editor.selection()[0] ?? ''),
          handles: isFree && screens?.used() === undefined,
          ruled: commands.hasRulers() ? screen() : undefined,
          touch,
          only: options.only?.(),
        }),
        ...commands.notedMarks(seen.has, host.clientWidth),
        ...commands.foreseen(),
      ]),
    );
    screens?.draw(scene, view, screen());
    pins?.draw(scene, view);
    field.draw();
    map?.draw();
    Object.assign(host.dataset, editor.signs());
    commands.look();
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
    ...options,
    measure: measuring(page),
    onChange: (diagram) => options.onChange?.(diagram),
    onDraw,
  });
  editor.set({ fixed: options.fixed ?? false });
  const screen = (): Size => ({ width: host.clientWidth, height: host.clientHeight });
  const commands = createCommands(editor, {
    ...options,
    screen,
    visit: visitFrom(page),
    isCalm: () => isStill(page.defaultView),
    newText: () => words().newText,
  });
  const screens = createScreens(host, editor, options, {
    before: over.parentNode === host ? over : undefined,
    onUse: onDraw,
  });
  const field = createTyping(host, editor, {
    className: 'meguri-field',
    label: () => words().typing,
    waitsFor: () =>
      waitingFor(host, editor, isDragging || isOfTables() || screens?.used() !== undefined, {
        touch,
        byKeys: byKeys(),
      }),
    done: () => host.focus({ preventScroll: true }),
    ...aroundTyping(editor, commands),
    isPlain: isOfTables,
  });
  const tools: DragTools = {
    editor,
    workflow: options.workflow,
    tables: () => (options.only?.() === 'database' ? commands : undefined),
    frameName: () => words().frameName,
    stays: () => options.only?.() === 'places',
    guide(next) {
      guides = next;
      onDraw();
    },
  };

  const stop = new AbortController();
  const { signal } = stop;
  const byKeys = watchKeyboards(host, { editor, isOwn, onChange: onDraw, signal });
  const ruler = createRuler(host, { ...tools, guides: () => guides, signal });
  const pen = createPen(tools);
  held.pen = pen;

  /** The handles are away while something is dragged, and back when it ends in any way. */
  const dragged = (isHeld: boolean): void => {
    isDragging = isHeld;
    if (!isHeld) onDraw();
  };
  const pointOf = pointOn(host, () => editor.state().view);
  const gestures = holdGestures(host, {
    view: () => editor.state().view,
    setView(view) {
      if (options.rests?.() === true) return;
      editor.set({ view: options.staysInSight === true ? commands.hold(view) : view });
    },
    leaves: (target) => screens?.holds(target) === true,
    hears: (target) => hasKeys(host) && !isOwn(target),
    press(at) {
      if (isOwn(at.target)) return undefined;
      ({ touch } = at);
      ruler.clear();
      Object.assign(host.dataset, { pointer: '' });
      host.focus({ preventScroll: true });
      pressed = { on: thingNear(editor, at.target, at.at), isHeld: isGrip(at.target) };
      const ruling = rulingAt(tools, at);
      if (ruling !== undefined) return watched(ruling, dragged);
      if (editor.state().tool === 'comment')
        return commenting(editor, at, (place) => options.onComment?.(place));
      isDrawing = editor.state().tool === 'pen' && !editor.state().fixed;
      const answer = isDrawing ? pen.press(at) : beginPress(tools, commands, at);
      return answer === undefined || 'pan' in answer ? answer : watched(answer, dragged);
    },
    hold(at) {
      const drag = longPressed(tools, at, { host, pointOf, onMenu: options.onMenu });
      return drag && watched(drag, dragged);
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

  holdClicks(host, {
    editor,
    commands,
    screens,
    pressed: () => pressed,
    pointOf,
    isOwn,
    onlySteps: options.onlySteps,
    only: options.only,
    isTouch: () => touch,
    isDrawing: () => isDrawing,
    cancel: gestures.cancel,
    naming: () => words().naming,
    onMenu: options.onMenu,
    signal,
  });
  drawn.hold(pointOf, signal);
  watchFocus(host, (at) => editor.state().typing !== undefined && !isOwn(at), onDraw, signal);
  const { whole = null, search } = options;
  holdKeys(host, {
    editor,
    commands,
    pen,
    cancel: () => gestures.cancel(),
    save: () => options.save?.(),
    search,
    isOfTables,
    isLimited: options.onlySteps,
    screens,
    isOwn,
    whole,
    signal,
  });
  const addPictures = holdBringing(host, {
    tools,
    commands,
    pointOf,
    noPicture: options.noPicture,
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
      pins = given && createPins(host, editor, given);
      onDraw();
    },
    letters: field,
    enter: (id) => screens?.enter(id) ?? false,
    screenPictures: async () => (await screens?.pictures()) ?? new Map(),
    renewScreens(catalog) {
      screens?.renew(catalog);
      onDraw();
    },
    appear() {
      hasAppeared = true;
      onDraw();
    },
    focus: () => host.focus({ preventScroll: true }),
    destroy() {
      commands.endActions();
      commands.pauseMotions();
      stop.abort();
      map?.destroy();
      screens?.destroy();
      gestures.destroy();
      resize.disconnect();
      field.destroy();
      page.defaultView?.cancelAnimationFrame(frame);
      drawn.destroy();
      [paper, over].forEach((svg) => svg.remove());
    },
  };
}
