/**
 * A double click: into the real screen of a shape, into its text or its points, or a new text where nothing is. And the right button,
 * which chooses what the menu is then about.
 */
import { middle, type Point } from '../canvas/geometry';
import { toScreen } from '../canvas/view';
import type { Commands } from './commands';
import type { Editor } from './editor';
import { nameAt, rename } from './naming';
import { meant, thingAt } from './picking';
import type { ScreenLayer } from './screens';

export type MenuAsked = {
  /** The point of the sheet that was pressed; `undefined` when it was asked for with the keyboard. */
  readonly at: Point | undefined;
  /** Where the menu opens. */
  readonly clientX: number;
  readonly clientY: number;
};
type Clicks = {
  editor: Editor;
  commands: Commands;
  screens: ScreenLayer | undefined;
  /** What the last press was on, and whether that was a handle over the drawing. */
  pressed: () => { on: string | undefined; isHeld: boolean };
  pointOf: (at: { clientX: number; clientY: number }) => Point;
  /** What takes the pointer itself, and has the menu of the browser. */
  isOwn: (target: EventTarget | null) => boolean;
  /** Whether the last press set a point of the pen. */
  isDrawing: () => boolean;
  /** Takes back the drag that a long press began. */
  cancel: () => boolean;
  /** What the field for the name of a screen is called. */
  naming: () => string;
  onMenu: ((asked: MenuAsked) => void) | undefined;
  signal: AbortSignal;
};

function doubleClicked({ editor, commands, screens, pressed }: Clicks, at: Point): void {
  const { on, isHeld } = pressed();
  // On what it is taken hold of by, such as the middle of a line, it is for the thing itself
  const [chosen, ...others] = editor.selection();
  const id = on ?? (isHeld && others.length === 0 ? chosen : undefined);
  if (id !== undefined && screens?.enter(id) === true) return;
  if (editor.state().fixed) return;
  const found = id === undefined ? undefined : meant(editor.scene(), id, editor.selection());
  const { knot } = commands.shaped() ?? {};
  if (knot !== undefined) commands.turnKnot(knot);
  else if (found !== undefined && commands.shapedBy() === 'points') commands.shape();
  else if (found !== undefined && commands.canCrop()) {
    if (commands.cropped() === undefined) commands.crop();
    else commands.endCropping();
  } else if (found !== undefined) {
    if (!commands.writeOnLineAt(found, at)) commands.type(found);
  } else if (id === undefined && !isHeld) {
    commands.add('text', at);
    const [added] = editor.selection();
    if (added !== undefined) commands.type(added);
  }
}

/** The menu key and Shift+F10 ask for the menu of what is chosen, wherever the pointer is. */
const isByKey = (event: MouseEvent): boolean =>
  'pointerType' in event && event.pointerType === '' && event.button !== 2;

const within = (value: number, size: number): number => Math.min(Math.max(value, 0), size);
/** Where the menu opens for the keyboard: on what is chosen, or else in the middle. */
function placeForKeys(host: HTMLElement, { editor }: Clicks): Omit<MenuAsked, 'at'> {
  const window = host.getBoundingClientRect();
  const chosen = editor.selection().length === 0 ? undefined : editor.bounds(editor.selection());
  const { view } = editor.state();
  const { x, y } =
    chosen === undefined
      ? { x: window.width / 2, y: window.height / 2 }
      : toScreen(view, middle(chosen));
  return {
    clientX: window.left + within(x, window.width),
    clientY: window.top + within(y, window.height),
  };
}
function asked(host: HTMLElement, clicks: Clicks, event: MouseEvent): MenuAsked {
  const { editor, cancel, pointOf } = clicks;
  cancel();
  if (isByKey(event)) return { at: undefined, ...placeForKeys(host, clicks) };
  const id = thingAt(event.target);
  const selection = editor.selection();
  const found = id === undefined ? undefined : meant(editor.scene(), id, selection);
  // The frame around what is chosen lies over it, and is no thing itself
  const isOnChosen =
    event.target instanceof Element && event.target.closest('.meguri-over') !== null;
  if (found === undefined && !isOnChosen) editor.select([]);
  else if (found !== undefined && !selection.includes(found)) editor.select([found]);
  const { clientX, clientY } = event;
  return { at: pointOf(event), clientX, clientY };
}

export function holdClicks(host: HTMLElement, clicks: Clicks): void {
  const { isOwn, isDrawing, onMenu, pointOf, signal } = clicks;
  host.addEventListener(
    'dblclick',
    (event) => {
      if (isOwn(event.target) || isDrawing()) return;
      const name = clicks.editor.state().fixed ? undefined : nameAt(event);
      if (name === undefined) doubleClicked(clicks, pointOf(event));
      else rename(host, name, { ...clicks, label: clicks.naming() });
    },
    { signal },
  );
  if (onMenu === undefined) return;
  host.addEventListener(
    'contextmenu',
    (event) => {
      event.stopPropagation();
      if (isOwn(event.target)) return;
      event.preventDefault();
      onMenu(asked(host, clicks, event));
    },
    { signal },
  );
}
