/** Drawing a new shape from one corner to the other. */
import { boxFrom, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { pointOnGrid } from '../canvas/grid';
import { tidy } from '../canvas/marks';
import { snappedEdges } from '../canvas/snapping';
import { plainOn, takingIn } from './boards';
import type { Commands } from './commands';
import { containerAt } from './containers';
import { gridOf, sheetAt, SNAP, type DragTools } from './drags';
import type { DrawnShape, ToolName } from './editorState';
import { namedApart } from './frames';
import { placedAt } from './sizes';
import { guidesSeen, standing } from './standing';
import { stampOf } from './templates';

export const isDrawn = (tool: ToolName): tool is DrawnShape =>
  tool === 'rectangle' || tool === 'ellipse' || tool === 'text' || tool === 'frame';

/** As wide as high, to the side where the pointer is. */
function evened(from: Point, to: Point): Point {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const size = Math.max(Math.abs(x), Math.abs(y));
  return { x: from.x + (x < 0 ? -size : size), y: from.y + (y < 0 ? -size : size) };
}

/** A press that goes nowhere puts the shape there as large as one from the list. */
export function spanning(
  { editor, guide, frameName = () => '' }: DragTools,
  commands: Commands,
  from: Pressed,
  what: DrawnShape,
): Drag {
  const sheet = editor.page();
  const scene = editor.scene();
  const before = editor.selection();
  const pressed = sheetAt(editor, from);
  const start = pointOnGrid(pressed, gridOf(sheet, from));
  // A press on the edge of a screen can be just beside it
  const home = containerAt(scene, pressed) ?? containerAt(scene, start);
  const made = commands.withNew(
    what === 'frame' ? stampOf(what, frameName()) : what,
    pressed,
    home,
  );
  // What it looks like by choice comes before how it looks in a screen
  const isPlain = editor.state().standard.shape === undefined;
  const page = isPlain ? plainOn(made.page, made.ids, what) : made.page;
  const fresh = { ids: made.ids, page: what === 'frame' ? namedApart(page, made.ids) : page };
  const taken = what === 'frame' ? takingIn(scene, home?.shape.id) : undefined;
  const { others } = standing(scene, []);
  const places = guidesSeen(editor);
  let last = fresh.page;
  const stop = (): void => {
    guide({});
    editor.draft(undefined);
    editor.set({ tool: 'select' });
  };
  return {
    move(at) {
      if (what === 'text') return;
      const to = pointOnGrid(sheetAt(editor, at), gridOf(sheet, at));
      const flat = boxFrom(start, at.shift ? evened(start, to) : to);
      const exact = sheetAt(editor, at);
      const isFree = !at.shift && !at.mod;
      const onto = snappedEdges(boxFrom(start, exact), isFree ? others : [], {
        reach: SNAP / editor.state().view.scale,
        pulls: { x: exact.x < start.x ? -1 : 1, y: exact.y < start.y ? -1 : 1 },
        ...(isFree ? { places } : {}),
      });
      const box = {
        ...flat,
        ...(onto.axes.includes('x') ? { x: onto.box.x, width: onto.box.width } : {}),
        ...(onto.axes.includes('y') ? { y: onto.box.y, height: onto.box.height } : {}),
      };
      if (box.width < 1 || box.height < 1) return;
      last = placedAt(fresh.page, new Map(fresh.ids.map((id) => [id, box])));
      const [frame] = fresh.ids;
      if (taken !== undefined && frame !== undefined) last = taken(last, frame, box);
      editor.draft(last);
      editor.select(fresh.ids);
      guide({
        lines: onto.lines,
        spaces: onto.sizes,
        says: `${String(tidy(box.width))} × ${String(tidy(box.height))}`,
      });
    },
    end(_, hasMoved) {
      stop();
      commands.put({ page: hasMoved ? last : fresh.page, ids: fresh.ids });
      const [id] = fresh.ids;
      if (what === 'text' && id !== undefined) commands.type(id);
    },
    cancel() {
      stop();
      editor.select(before);
    },
  };
}
