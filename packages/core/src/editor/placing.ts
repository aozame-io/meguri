/** What is dragged in from outside the drawing: shown where it would land, and put there. */
import type { Point } from '../canvas/geometry';
import type { Commands } from './commands';
import { containerAt } from './containers';
import type { DragTools } from './drags';
import type { Stamp } from './softening';

type Spot = { readonly clientX: number; readonly clientY: number };

/** With `drops` it stays on the page; until then there is only a draft of it, and none outside the drawing. `false` when it is there. */
export const placing =
  (
    host: HTMLElement,
    { editor, guide }: DragTools,
    commands: Commands,
    pointOf: (at: Spot) => Point,
  ) =>
  (what: Stamp, at: Spot, drops: boolean): boolean => {
    const box = host.getBoundingClientRect();
    const isOver =
      at.clientX >= box.left &&
      at.clientX <= box.right &&
      at.clientY >= box.top &&
      at.clientY <= box.bottom;
    editor.draft(undefined);
    const point = pointOf(at);
    const home = isOver && !drops ? containerAt(editor.scene(), point) : undefined;
    guide({ home });
    if (!isOver || editor.state().fixed) return false;
    if (drops) {
      host.focus({ preventScroll: true });
      const line = what === 'text' ? commands.lineAt(point) : undefined;
      if (line !== undefined) {
        editor.select([line]);
        if (!commands.writeOnLineAt(line, point)) commands.writeOnLine(line, 'middle');
        return true;
      }
      const between = commands.withNewOnLine(what, point);
      if (between === undefined) commands.add(what, point);
      else commands.put(between);
      const [added] = editor.selection();
      if (what === 'text' && added !== undefined) commands.type(added);
    } else
      editor.draft(
        (commands.withNewOnLine(what, point) ?? commands.withNew(what, point, home)).page,
      );
    return true;
  };
