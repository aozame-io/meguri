/** Dragging what is chosen to another place: on the grid, or in line with what stands around it. */
import { add, minus, type Box } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { moveOnGrid } from '../canvas/grid';
import { snapped } from '../canvas/snapping';
import { boundsOf, type Scene } from '../draw/scene';
import type { Page } from '../model';
import { isOnLine, withInner, type Placed } from '../shapes/place';
import { containerAt, rehomed } from './containers';
import { copyOf, topmost } from './copies';
import { gridOf, sheetAt, type DragTools } from './drags';
import { moved } from './edits';
import { chosenBy, meant } from './picking';
import { slotAt, slotted } from './stacks';

/** How near a shape has to come to another to line up with it, in pixels. */
const SNAP = 6;
/** The boxes of the shapes that a drag of these can line up with. */
function standing(scene: Scene, ids: readonly string[]): { all: Box[]; others: Box[] } {
  const going = withInner(scene.family, ids);
  const boxes = (without: ReadonlySet<string>): Box[] =>
    [...scene.placed.values()].flatMap(({ shape }) =>
      without.has(shape.id) || shape.shape === 'group' || isOnLine(scene.family, shape)
        ? []
        : (boundsOf(scene, shape.id) ?? []),
    );
  return { all: boxes(new Set()), others: boxes(going) };
}

type Goal = {
  /** What is let go over a container goes into it, and what is let go beside its own comes out. */
  readonly home: Placed | undefined;
  /** In a stack, the shape that it goes before. */
  readonly slot: string | undefined;
};
const settled = (next: Page, going: readonly string[], { home, slot }: Goal): Page => {
  const put = rehomed(next, going, home?.shape.id);
  return home?.shape.stack === undefined ? put : slotted(put, going, home.shape.id, slot);
};

/** Moves what is chosen; with Alt, a copy of it. A press that does not move chooses the thing itself. */
export function moving({ editor, guide }: DragTools, from: Pressed, id: string): Drag {
  const before = editor.selection();
  const isChosen = before.includes(id);
  if (!isChosen) editor.select(chosenBy(editor.scene(), before, id, { adds: from.shift }));
  const page = editor.page();
  const ids = editor.selection();
  const start = sheetAt(editor, from);
  // Of a chosen cell it is the table that goes
  const top = topmost(page, ids);
  const box = editor.bounds(top);
  const around = standing(editor.scene(), top);
  const copy = copyOf(page, ids, { x: 0, y: 0 }, editor.layer());
  const still = editor.scene();
  const own = withInner(still.family, top);
  let last: { page: Page; ids: readonly string[] } = { page, ids };
  return {
    move(at) {
      const way = minus(sheetAt(editor, at), start);
      const flat = Math.abs(way.x) > Math.abs(way.y) ? { x: way.x, y: 0 } : { x: 0, y: way.y };
      const to = at.shift ? flat : way;
      const onto =
        box === undefined || at.mod
          ? undefined
          : snapped({ ...box, ...add(box, to) }, at.alt ? around.all : around.others, {
              reach: SNAP / editor.state().view.scale,
              axes: (['x', 'y'] as const).filter((axis) => to[axis] !== 0),
            });
      const grid = moveOnGrid(box ?? to, to, gridOf(page, at));
      // Something to line up with comes before the grid
      const by = {
        x: onto?.x === undefined ? grid.x : to.x + onto.x,
        y: onto?.y === undefined ? grid.y : to.y + onto.y,
      };
      const going = at.alt ? undefined : own;
      const home = containerAt(still, sheetAt(editor, at), going);
      const slot = home && slotAt(still, home, sheetAt(editor, at), going);
      // A stack finds the place, so there is nothing to line up with
      guide({ lines: home?.shape.stack === undefined ? onto?.lines : undefined, home });
      last = at.alt
        ? { page: settled(moved(copy.page, copy.ids, by), copy.ids, { home, slot }), ids: copy.ids }
        : { page: settled(moved(page, top, by), top, { home, slot }), ids };
      editor.draft(last.page, at.alt ? copy.ids : top);
    },
    end(at, hasMoved) {
      guide({});
      if (hasMoved) editor.edit(() => last.page, { select: last.ids });
      else if (at.shift && isChosen) editor.select(before.filter((other) => other !== id));
      else if (isChosen && !at.shift) editor.select([meant(editor.scene(), id, [id]) ?? id]);
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}
