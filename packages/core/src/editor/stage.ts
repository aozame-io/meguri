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
import type { Diagram } from '../model';
import { holdClipboard } from './clipboard';
import { createCommands, type Commands, type Stamp } from './commands';
import { containerAt } from './containers';
import type { DragTools } from './drags';
import { holdFiles } from './dropping';
import { createEditor, type Editor } from './editor';
import { watchFocus } from './focusLine';
import { gridMarks } from './gridMarks';
import { visitFrom } from './links';
import { createMinimap, type Minimap } from './minimap';
import { overlayOf, type Guides } from './overlay';
import { meant, thingAt } from './picking';
import { picturesOf } from './pictures';
import { placing } from './placing';
import { beginPress, hovered } from './pressing';
import { createScreens, type Screens } from './screens';
import { createSight } from './sight';
import { holdKeys } from './stageKeys';
import { createTyping } from './typing';

export type StageOptions = {
  diagram: Diagram;
  /** Only to look at: nothing in it can be changed. */
  fixed?: boolean;
  /** What a new text says, and the name of the field a text is typed in. */
  words?: () => { newText: string; typing: string };
  onChange?: (diagram: Diagram) => void;
  /** Something that the panels show is another now. */
  onState?: () => void;
  save?: () => (() => void) | undefined;
  /** Files were let go or pasted, and none of them is a picture that can be shown. */
  noPicture?: () => void;
  /** Ctrl+F: the field to look for a text in. */
  search?: () => void;
  /** What a shape shows whose data has a `screen`: a page of an app or a component, by that name. */
  screens?: Screens;
  /** The whole editor, with the panels. The keys with Ctrl work in all of it. */
  whole?: HTMLElement | null;
};
export type Stage = {
  readonly editor: Editor;
  readonly commands: Commands;
  /** Shows what is dragged in from outside where it would land; `undefined` when it left again. */
  place: (what: Stamp, at: { clientX: number; clientY: number }, drops: boolean) => void;
  /** Puts the pictures among the files on the page. */
  addPictures: (files: readonly Blob[]) => void;
  /** Draws the small picture of the page there; nowhere with `undefined`. */
  mapOn: (place: HTMLElement | undefined) => void;
  /** Lets the pointer and the keys into the real screen of that shape, or into none. `false` when it shows none. */
  enter: (id: string | undefined) => boolean;
  /** Draws from now on: the place for the drawing has the size that it keeps. */
  appear: () => void;
  destroy: () => void;
};

const SVG = 'http://www.w3.org/2000/svg';

const WORDS = { newText: 'Text', typing: 'Text' };

let count = 0;

export function createStage(host: HTMLElement, options: StageOptions): Stage {
  const page = host.ownerDocument;
  host.classList.add('meguri-canvas');
  count += 1;
  const gridId = `meguri-grid-${String(count)}`;
  const [paper, over] = ['meguri-paper', 'meguri-over'].map((name) => {
    const svg = page.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', name);
    host.append(svg);
    return svg;
  });
  /** What takes the pointer and the keys itself: the field for a text, or the screen in use. */
  const isOwn = (target: EventTarget | null): boolean =>
    target instanceof Element &&
    (target.closest('textarea') !== null || screens?.holds(target) === true);
  let guides: Guides = {};
  let touch = false;
  let isDragging = false;
  let hasAppeared = false;
  let frame = 0;
  let pressed: string | undefined;
  let map: Minimap | undefined;

  const sight = createSight();
  const draw = (): void => {
    frame = 0;
    if (paper === undefined || over === undefined || !hasAppeared) return;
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
    field.draw();
    map?.draw();
    Object.assign(host.dataset, editor.signs());
    options.onState?.();
  };
  let typed: string | undefined;
  const onDraw = (): void => {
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
    newText: () => (options.words?.() ?? WORDS).newText,
  });
  const screens =
    options.screens && createScreens(host, { open: options.screens, before: over, onUse: onDraw });
  const field = createTyping(host, editor, {
    className: 'meguri-field',
    label: () => (options.words?.() ?? WORDS).typing,
    done: () => {
      host.focus({ preventScroll: true });
    },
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

  const gestures = holdGestures(host, {
    view: () => editor.state().view,
    setView(view) {
      editor.set({ view });
    },
    leaves: (target) => screens?.holds(target) === true,
    press(at) {
      if (isOwn(at.target)) return undefined;
      ({ touch } = at);
      Object.assign(host.dataset, { pointer: '' });
      host.focus({ preventScroll: true });
      pressed = thingAt(at.target);
      const answer = beginPress(tools, commands, at);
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
      hovered(tools, commands, { at, host, target: guides.target });
    },
  });

  const pointOf = (at: { clientX: number; clientY: number }): Point => {
    const box = host.getBoundingClientRect();
    return toSheet(editor.state().view, { x: at.clientX - box.left, y: at.clientY - box.top });
  };
  const stop = new AbortController();
  const { signal } = stop;
  host.addEventListener(
    'dblclick',
    (event) => {
      if (isOwn(event.target)) return;
      if (pressed !== undefined && screens?.enter(pressed) === true) return;
      if (editor.state().fixed) return;
      const id =
        pressed === undefined ? undefined : meant(editor.scene(), pressed, editor.selection());
      if (id !== undefined) commands.type(id);
      else if (pressed === undefined) {
        commands.add('text', pointOf(event));
        const [added] = editor.selection();
        if (added !== undefined) commands.type(added);
      }
    },
    { signal },
  );
  watchFocus(host, signal);
  const { whole = null, search } = options;
  holdKeys(host, {
    editor,
    commands,
    cancel: () => gestures.cancel(),
    save: () => options.save?.(),
    search,
    screens,
    isOwn,
    whole,
    signal,
  });
  const addPictures = async (files: readonly Blob[], point?: Point): Promise<void> => {
    const things = await picturesOf(files, page);
    if (signal.aborted || editor.state().fixed) return;
    if (things.length === 0) options.noPicture?.();
    else commands.stamp(things, point);
  };
  const onPictures = (files: readonly Blob[], point?: Point): void => {
    void addPictures(files, point);
  };
  holdClipboard(host, { editor, commands, onPictures, whole, signal });
  holdFiles(host, {
    over(at) {
      const isFree = at !== undefined && !editor.state().fixed;
      tools.guide({ home: isFree ? containerAt(editor.scene(), pointOf(at)) : undefined });
      return isFree;
    },
    drop(files, at) {
      host.focus({ preventScroll: true });
      onPictures(files, pointOf(at));
    },
    signal,
  });
  const resize = new ResizeObserver(onDraw);
  resize.observe(host);

  return {
    editor,
    commands,
    place: placing(host, tools, commands, pointOf),
    addPictures: onPictures,
    mapOn(place) {
      map?.destroy();
      map = place === undefined ? undefined : createMinimap(place, editor, screen);
      onDraw();
    },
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
      paper?.remove();
      over?.remove();
    },
  };
}
