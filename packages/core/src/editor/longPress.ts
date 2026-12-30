/** What a finger does that stays where it came down: it asks for the menu, moves what it is on, or draws a frame. */
import type { ThingId } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { askedAt, type MenuAsked } from './doubleClick';
import { framing, type DragTools } from './drags';
import { isGrip } from './grips';
import { moving } from './moving';
import { meant, thingAt } from './picking';

type Menu = {
  host: HTMLElement;
  pointOf: (at: { clientX: number; clientY: number }) => Point;
  onMenu: ((asked: MenuAsked) => void) | undefined;
};

/**
 * A long press. What is under the finger is chosen, and moves along with it; an empty place begins a frame around several
 * things. Lifted where it came down, the finger asks for the menu: that would close at once if it came before. Safari on a
 * phone or a tablet tells nobody of a long press.
 */
export function longPressed(
  tools: DragTools,
  at: Pressed,
  { host, pointOf, onMenu }: Menu,
): Drag | undefined {
  const { editor } = tools;
  const { fixed, tool } = editor.state();
  if (tool !== 'select' && tool !== 'scale' && tool !== 'hand') return undefined;
  const { left, top } = host.getBoundingClientRect();
  const { target } = at;
  const spot = { target, clientX: left + at.at.x, clientY: top + at.at.y };
  const id = thingAt(target);
  const found = id === undefined ? undefined : meant(editor.scene(), id, editor.selection());
  const drag = dragFor(tools, at, { found, stays: fixed || tool === 'hand' || isGrip(target) });
  return {
    move: (to) => drag?.move(to),
    cancel: () => drag?.cancel(),
    end(last, hasMoved) {
      if (hasMoved) drag?.end(last, hasMoved);
      else {
        // As a click it would leave only one of several that are chosen
        drag?.cancel();
        onMenu?.(askedAt({ editor, pointOf }, spot));
      }
    },
  };
}

function dragFor(
  tools: DragTools,
  at: Pressed,
  { found, stays }: { found: ThingId | undefined; stays: boolean },
): Drag | undefined {
  if (stays) return undefined;
  if (found === undefined) return framing(tools, at);
  if (!tools.editor.selection().includes(found)) tools.editor.select([found]);
  return moving(tools, at, found);
}
