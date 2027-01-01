import { NO_THING, ThingId, sure } from '../brands';
import { holds } from '../canvas/geometry';
/** What a press on the drawing begins: moving, resizing, turning, drawing a line or a frame, or moving the sheet. */
import type { Drag, GestureOptions, Pressed } from '../canvas/gestures';
import { isHandle } from '../canvas/handles';
import { toSheet } from '../canvas/view';
import { lineTextBox } from '../draw/textBounds';
import { endAt } from '../model';
import { isHit } from '../shapes/place';
import { bending, bendNear, movingText } from './bending';
import { blendingAt } from './blending';
import { hasGround } from './boards';
import { buildAt } from './building';
import type { Commands } from './commands';
import { croppingAt } from './cropping';
import { framing, resizing, turning, type DragTools } from './drags';
import type { Editor } from './editor';
import type { Side } from './edits';
import { eraseAt } from './erasing';
import { fillAt } from './filling';
import { strokeAt } from './freehand';
import { HELD } from './grips';
import { lassoAt } from './lassoing';
import { leaning } from './leaning';
import { linking, nearOf, reconnecting } from './lineDrags';
import { makingRoom } from './makingRoom';
import { moving } from './moving';
import type { Guides } from './overlay';
import { chosenBy, meant, thingAt, thingNear } from './picking';
import { piecingAt } from './pieces';
import { aimAt } from './ports';
import { pullingAt } from './pulling';
import { framingKnots, shapingAt } from './shapingHands';
import { sourceAt } from './sourcing';
import { isDrawn, spanning } from './spanning';

const isSide = (name: string | undefined): name is Side =>
  name === 'n' || name === 'e' || name === 's' || name === 'w';

function onHandle(tools: DragTools, commands: Commands, at: Pressed): Drag | undefined {
  const grip = at.target instanceof Element ? at.target.closest<SVGElement>(HELD) : null;
  if (grip === null) return undefined;
  const { handle, side, turn, lean, end, bend, text, fold } = grip.dataset;
  if (fold !== undefined) {
    if (grip.dataset['branch'] !== undefined)
      return onClick(() => void commands.foldBranch(sure(ThingId, fold)));
    const isOpen = grip.dataset['open'] !== undefined;
    return onClick(() => commands.fold(isOpen, [sure(ThingId, fold)]));
  }
  if (handle !== undefined && isHandle(handle)) return resizing(tools, at, handle);
  if (bend !== undefined) return bending(tools, at, bend);
  if (text !== undefined) return movingText(tools, at);
  if (turn !== undefined) return turning(tools, at);
  if (lean !== undefined) return leaning(tools, at);
  if (end === 'from' || end === 'to') return reconnecting(tools, end);
  const [id] = tools.editor.selection();
  if (!isSide(side) || id === undefined) return undefined;
  return linking(tools, endAt(id), {
    click() {
      commands.continue(side, id);
    },
  });
}

/** A press on a sign, which counts when it is let go there. */
const onClick = (act: () => void): Drag => ({
  move() {
    // It stays where it is
  },
  end(_, hasMoved) {
    if (!hasMoved) act();
  },
  cancel() {
    // Nothing was done yet
  },
});

function newLine(tools: DragTools, at: Pressed): Drag {
  const { editor } = tools;
  const { grid, gridSize } = editor.page();
  const { end } = aimAt(editor.scene(), toSheet(editor.state().view, at.at), {
    near: nearOf(editor, at.touch),
    scale: editor.state().view.scale,
    grid: grid ? gridSize : 0,
  });
  return linking(tools, end, {
    ended() {
      editor.set({ tool: 'select' });
    },
  });
}

/**
 * A line between two things cannot go anywhere else, so a drag bends it where it is held, without choosing it first. A
 * press that goes nowhere chooses it.
 */
function pullingLine(tools: DragTools, at: Pressed, id: ThingId): Drag | undefined {
  const { editor } = tools;
  const laid = editor.scene().lines.get(id);
  // Between tables a line finds its way itself
  if (laid === undefined || tools.tables?.() !== undefined) return undefined;
  if (at.shift || at.alt || at.touch) return undefined;
  if (laid.line.from.thing === undefined || laid.line.to.thing === undefined) return undefined;
  if (editor.selection().some((one) => one !== id)) return undefined;
  const spot = toSheet(editor.state().view, at.at);
  const words = lineTextBox(laid, editor.measure);
  const which = bendNear(laid, spot);
  editor.select([id]);
  if (words !== undefined && holds(words, spot)) return movingText(tools, at);
  return which === undefined ? undefined : bending(tools, at, String(which), spot);
}

/**
 * Inside a chosen shape without a color, where nothing is under the pointer: a drag moves the shape all the same, and a
 * click goes through it.
 */
function insideChosen(tools: DragTools, at: Pressed): Drag | undefined {
  const { editor } = tools;
  const [id, second] = editor.selection();
  const placed = editor.scene().placed.get(id ?? NO_THING);
  if (id === undefined || second !== undefined || placed === undefined || at.shift)
    return undefined;
  const { container, shape } = placed.shape;
  if (container || shape === 'group' || !isHit(placed, toSheet(editor.state().view, at.at)))
    return undefined;
  const drag = moving(tools, at, id);
  return {
    ...drag,
    end(last, hasMoved) {
      if (hasMoved) drag.end(last, hasMoved);
      else editor.select([]);
    },
  };
}

/** The sign of a note opens it, when it is let go there. A press on anything else closes the one that is open. */
function onNote(commands: Commands, { target }: Pressed): Drag | undefined {
  const sign = target instanceof Element ? target.closest<SVGElement>('[data-note]') : null;
  if (sign === null) {
    commands.readNote(undefined);
    return undefined;
  }
  return onClick(() => commands.readNote(sign.dataset['note']));
}

/** The empty part of a screen that is not chosen: its name moves it, and once it is chosen all of it does. */
const isBare = (editor: Editor, at: Pressed, found: ThingId, id: ThingId | undefined): boolean =>
  found === id &&
  !at.alt &&
  !editor.selection().includes(found) &&
  hasGround(editor.scene().family, found) &&
  !(at.target instanceof Element && at.target.closest('[data-name]') !== null);

/** A drag there chooses what is in the screen. A press that goes nowhere chooses the screen. */
function throughScreen(tools: DragTools, at: Pressed, id: ThingId): Drag {
  const { editor } = tools;
  const before = editor.selection();
  const drag = framing(tools, at);
  return {
    ...drag,
    end(last, hasMoved) {
      drag.end(last, hasMoved);
      if (!hasMoved) editor.select(chosenBy(editor.scene(), before, id, { adds: at.shift }));
    },
  };
}

export function beginPress(
  tools: DragTools,
  commands: Commands,
  at: Pressed,
): ReturnType<GestureOptions['press']> {
  const { editor } = tools;
  const { fixed, tool, sketching } = editor.state();
  if (tool === 'hand') return { pan: true };
  if (!fixed && tool === 'line') return newLine(tools, at);
  if (!fixed && isDrawn(tool)) return spanning(tools, commands, at, tool);
  const draws = tool === 'freehand' ? strokeAt : tool === 'eraser' ? eraseAt : undefined;
  if (!fixed && draws !== undefined)
    return at.touch && sketching.onlyPen ? { pan: true } : draws(tools, at);
  if (!fixed && tool === 'bucket') return fillAt(tools, at);
  if (!fixed && tool === 'builder') {
    const drag = buildAt(tools, at);
    if (drag !== undefined) return drag;
    // Beside the pieces it is over
    editor.set({ tool: 'select' });
  }
  if (!fixed && tool === 'source') {
    const pressed = thingNear(editor, at.target, at.at);
    return sourceAt(editor, pressed && meant(editor.scene(), pressed, editor.selection()));
  }
  if (!fixed && tool === 'lasso') return lassoAt(tools, commands, at);
  const note = onNote(commands, at);
  if (note !== undefined) return note;
  const grip = fixed
    ? undefined
    : (pullingAt(tools, at) ??
      shapingAt(tools, commands, at) ??
      piecingAt(tools, commands, at) ??
      croppingAt(tools, at) ??
      blendingAt(tools, at) ??
      onHandle(tools, commands, at));
  if (grip !== undefined) return grip;
  const id = thingNear(editor, at.target, at.at);
  const framed = id === undefined && !at.touch ? framingKnots(tools, commands, at) : undefined;
  if (framed !== undefined) return framed;
  if (id === commands.shaped()?.placed.shape.id) commands.chooseKnot(undefined);
  else commands.endShaping();
  if (id === commands.pieced()?.placed.shape.id) commands.choosePiece(undefined);
  else commands.endPieces();
  commands.endCropping();
  commands.endBlending();
  const selection = editor.selection();
  const found = id === undefined ? undefined : meant(editor.scene(), id, selection);
  // A finger moves the sheet, until it has chosen the thing it is on
  if (fixed || (at.touch && (found === undefined || !selection.includes(found))))
    return {
      pan: true,
      tap() {
        if (fixed && id !== undefined && commands.follow(id)) return;
        editor.select(
          found === undefined ? [] : chosenBy(editor.scene(), selection, found, { adds: at.shift }),
        );
      },
    };
  if (found !== undefined && isBare(editor, at, found, id)) return throughScreen(tools, at, found);
  if (found !== undefined) return pullingLine(tools, at, found) ?? moving(tools, at, found);
  if (at.mod && at.shift) return makingRoom(tools, at);
  return insideChosen(tools, at) ?? framing(tools, at);
}

/** A pointer over the drawing that is not pressed: what a line would begin at, or whether a click opens something. */
export function hovered(
  tools: DragTools,
  commands: Commands,
  { at, host, target }: { at: Pressed; host: HTMLElement; target: Guides['target'] },
): void {
  const { editor } = tools;
  const { tool, view, fixed } = editor.state();
  const on = fixed && tool !== 'hand' ? thingAt(at.target) : undefined;
  host.toggleAttribute('data-link', on !== undefined && commands.hasLink(on));
  if (tool !== 'line' || fixed) return;
  const { over } = aimAt(editor.scene(), toSheet(view, at.at), {
    near: 0,
    grid: 0,
    scale: view.scale,
  });
  if (over !== target) tools.guide({ target: over });
}
