/** What a press on the drawing begins: moving, resizing, turning, drawing a line or a frame, or moving the sheet. */
import type { Drag, GestureOptions, Pressed } from '../canvas/gestures';
import { isHandle } from '../canvas/handles';
import { toSheet } from '../canvas/view';
import { endAt } from '../model';
import { bending, movingText } from './bending';
import { blendingAt } from './blending';
import type { Commands } from './commands';
import { croppingAt } from './cropping';
import { framing, resizing, turning, type DragTools } from './drags';
import type { Side } from './edits';
import { strokeAt } from './freehand';
import { HELD } from './grips';
import { linking, nearOf, reconnecting } from './lineDrags';
import { makingRoom } from './makingRoom';
import { moving } from './moving';
import type { Guides } from './overlay';
import { chosenBy, meant, thingAt } from './picking';
import { piecingAt } from './pieces';
import { aimAt } from './ports';
import { pullingAt } from './pulling';
import { framingKnots, shapingAt } from './shapingHands';

const isSide = (name: string | undefined): name is Side =>
  name === 'n' || name === 'e' || name === 's' || name === 'w';

function onHandle(tools: DragTools, commands: Commands, at: Pressed): Drag | undefined {
  const grip = at.target instanceof Element ? at.target.closest<SVGElement>(HELD) : null;
  if (grip === null) return undefined;
  const { handle, side, turn, end, bend, text, fold } = grip.dataset;
  if (fold !== undefined) return folding(commands, fold, grip.dataset['open'] !== undefined);
  if (handle !== undefined && isHandle(handle)) return resizing(tools, at, handle);
  if (bend !== undefined) return bending(tools, at, bend);
  if (text !== undefined) return movingText(tools, at);
  if (turn !== undefined) return turning(tools, at);
  if (end === 'from' || end === 'to') return reconnecting(tools, end);
  const [id] = tools.editor.selection();
  if (!isSide(side) || id === undefined) return undefined;
  return linking(tools, endAt(id), {
    click() {
      commands.continue(side, id);
    },
  });
}

/** A press on the sign of a container, which counts when it is let go there. */
const folding = (commands: Commands, id: string, isOpen: boolean): Drag => ({
  move() {
    // It stays where it is
  },
  end(_, hasMoved) {
    if (!hasMoved) commands.fold(isOpen, [id]);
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

export function beginPress(
  tools: DragTools,
  commands: Commands,
  at: Pressed,
): ReturnType<GestureOptions['press']> {
  const { editor } = tools;
  const { fixed, tool } = editor.state();
  if (tool === 'hand') return { pan: true };
  if (!fixed && tool === 'line') return newLine(tools, at);
  if (!fixed && tool === 'freehand') return strokeAt(tools, at);
  const grip = fixed
    ? undefined
    : (pullingAt(tools, at) ??
      shapingAt(tools, commands, at) ??
      piecingAt(tools, commands, at) ??
      croppingAt(tools, at) ??
      blendingAt(tools, at) ??
      onHandle(tools, commands, at));
  if (grip !== undefined) return grip;
  const id = thingAt(at.target);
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
  if (found !== undefined) return moving(tools, at, found);
  return at.mod && at.shift ? makingRoom(tools, at) : framing(tools, at);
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
