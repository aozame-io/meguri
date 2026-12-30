/**
 * A double click: into the real screen of a shape, into its text or its points, or a new text where nothing is. And the right button,
 * which chooses what the menu is then about.
 */
import type { ThingId } from '../brands';
import { holds, middle, type Point } from '../canvas/geometry';
import { toScreen } from '../canvas/view';
import type { Only } from '../database/only';
import type { Commands } from './commands';
import type { Editor } from './editor';
import { FORMLESS } from './kinds';
import { nameAt, rename } from './naming';
import { meant, thingNear } from './picking';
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
  pressed: () => { on: ThingId | undefined; isHeld: boolean };
  pointOf: (at: { clientX: number; clientY: number }) => Point;
  /** What takes the pointer itself, and has the menu of the browser. */
  isOwn: (target: EventTarget | null) => boolean;
  /** Whether a double click beside all things begins no text. */
  onlySteps: (() => boolean) | undefined;
  /** What alone can come to the page. Then a table comes there, and no text. */
  only: (() => Only | undefined) | undefined;
  /** Whether the last press was one of a finger. */
  isTouch: () => boolean;
  /** Whether the last press set a point of the pen. */
  isDrawing: () => boolean;
  /** Takes back the drag that a long press began. */
  cancel: () => boolean;
  /** What the field for the name of a screen is called. */
  naming: () => string;
  onMenu: ((asked: MenuAsked) => void) | undefined;
  signal: AbortSignal;
};

function doubleClicked(
  { editor, commands, screens, pressed, onlySteps, only }: Clicks,
  at: Point,
): void {
  const { on, isHeld } = pressed();
  // On what it is taken hold of by, such as the middle of a line, it is for the thing itself
  const [chosen, ...others] = editor.selection();
  const id = on ?? (isHeld && others.length === 0 ? chosen : undefined);
  const { fixed } = editor.state();
  // The name that stands beside a screen is a text to change, and not a part of the screen
  const box = id === undefined || fixed ? undefined : editor.bounds([id]);
  const isBeside = box !== undefined && !holds(box, at);
  if (id !== undefined && !isBeside && screens?.enter(id) === true) return;
  if (fixed) return;
  const found = id === undefined ? undefined : meant(editor.scene(), id, editor.selection());
  const { knot } = commands.shaped() ?? {};
  if (knot !== undefined) commands.turnKnot(knot);
  else if (commands.madeBy() !== undefined) commands.showPieces();
  else if (found !== undefined && commands.shapedBy() === 'points') commands.shape();
  else if (found !== undefined && commands.canCrop()) {
    if (commands.cropped() === undefined) commands.crop();
    else commands.endCropping();
  } else if (found !== undefined) {
    if (!commands.writeOnLineAt(found, at)) commands.type(found);
  } else if (id === undefined && !isHeld && onlySteps?.() !== true) {
    const held = only?.();
    if (held === 'database') commands.addTable(at);
    if (held !== undefined) return;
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
type Spot = Pick<MouseEvent, 'target' | 'clientX' | 'clientY'>;
/** Chooses what is there, and says where its menu opens. */
export function askedAt(
  { editor, pointOf }: Pick<Clicks, 'editor' | 'pointOf'>,
  event: Spot,
): MenuAsked {
  const id = thingNear(editor, event.target, toScreen(editor.state().view, pointOf(event)));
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
function asked(host: HTMLElement, clicks: Clicks, event: MouseEvent): MenuAsked {
  clicks.cancel();
  return isByKey(event) ? { at: undefined, ...placeForKeys(host, clicks) } : askedAt(clicks, event);
}

/** Two taps within so many milliseconds, and so many pixels, are a double tap. */
const [SOON, NEAR] = [450, 28];
/** Calls this for a double click, and for a double tap where the browser has no such event for it. */
function onDouble(
  host: HTMLElement,
  { isTouch, signal }: Clicks,
  act: (at: MouseEvent) => void,
): void {
  let last: MouseEvent | undefined;
  let doneAt = -Infinity;
  host.addEventListener(
    'click',
    (event) => {
      const before = last;
      last = isTouch() ? event : undefined;
      if (before === undefined || last === undefined) return;
      const isNear =
        Math.hypot(event.clientX - before.clientX, event.clientY - before.clientY) <= NEAR;
      if (!isNear || event.timeStamp - before.timeStamp > SOON) return;
      last = undefined;
      doneAt = event.timeStamp;
      act(event);
    },
    { signal },
  );
  host.addEventListener(
    'dblclick',
    (event) => {
      if (event.timeStamp - doneAt > SOON) act(event);
    },
    { signal },
  );
}

/** So long a finger may stay for a tap, before it asks for the menu. */
const TAP = 450;
/** Whether another tap on the shape writes in it: it is one thing with a text, and a tap means nothing else there. */
function isWritten({ editor, commands, only }: Clicks, id: ThingId): boolean {
  const shape = editor.scene().placed.get(id)?.shape;
  return (
    shape !== undefined &&
    !shape.container &&
    !FORMLESS.has(shape.shape) &&
    !editor.state().fixed &&
    only?.() === undefined &&
    !commands.canCrop() &&
    commands.madeBy() === undefined &&
    commands.shaped() === undefined
  );
}
/** A finger has no keys: a tap on the shape that is chosen already begins to write in it, as two taps do on any other. */
function onTapAgain(host: HTMLElement, clicks: Clicks): void {
  const { editor, commands, isOwn, isTouch, pressed, signal } = clicks;
  let before: { readonly id: ThingId; readonly down: PointerEvent } | undefined;
  host.addEventListener(
    'pointerdown',
    (event) => {
      const [id, second] = editor.selection();
      before = id === undefined || second !== undefined ? undefined : { id, down: event };
    },
    { signal, capture: true },
  );
  host.addEventListener(
    'click',
    (event) => {
      const was = before;
      before = undefined;
      if (was === undefined || !isTouch() || isOwn(event.target) || clicks.isDrawing()) return;
      const [id, second] = editor.selection();
      const { on, isHeld } = pressed();
      if (id !== was.id || second !== undefined || on === undefined || isHeld) return;
      const { down } = was;
      const isMoved =
        Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > NEAR / 2;
      if (isMoved || event.timeStamp - down.timeStamp > TAP) return;
      if (meant(editor.scene(), on, [id]) === id && isWritten(clicks, id)) commands.type(id);
    },
    { signal },
  );
}

export function holdClicks(host: HTMLElement, clicks: Clicks): void {
  const { isOwn, isDrawing, onMenu, pointOf, signal } = clicks;
  onTapAgain(host, clicks);
  onDouble(host, clicks, (event) => {
    if (isOwn(event.target) || isDrawing()) return;
    const name = clicks.editor.state().fixed ? undefined : nameAt(event);
    if (name === undefined) doubleClicked(clicks, pointOf(event));
    else rename(host, name, { ...clicks, label: clicks.naming() });
  });
  if (onMenu === undefined) return;
  host.addEventListener(
    'contextmenu',
    (event) => {
      event.stopPropagation();
      if (isOwn(event.target)) return;
      event.preventDefault();
      // Where the browser tells of a long press, the drawing has seen it by itself (`longPressed`)
      if ('pointerType' in event && event.pointerType === 'touch') return;
      onMenu(asked(host, clicks, event));
    },
    { signal },
  );
}
