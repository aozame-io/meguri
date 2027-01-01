/** Dragging what is chosen to another place: on the grid, or in line with what stands around it. */
import type { ThingId } from '../brands';
import { add, middle, minus, type Box, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { moveOnGrid } from '../canvas/grid';
import { snapped, type Snapped } from '../canvas/snapping';
import { evenGaps, evenly } from '../canvas/spacing';
import { withTables } from '../database/only';
import type { Scene } from '../draw/scene';
import type { Page } from '../model';
import { isOn, withInner, type Placed } from '../shapes/place';
import { containerAt, rehomed } from './containers';
import { copyOf, noteCopies, topmost } from './copies';
import { gridOf, sheetAt, SNAP, type DragTools } from './drags';
import { moved, patched } from './edits';
import { hungOn } from './minding';
import { branchOf, isLeftOf, mindOf, withBranches } from './minds';
import { beneath } from './nearby';
import { chosenBy, meant } from './picking';
import { slotAt, slotted } from './stacks';
import { guidesSeen, standing } from './standing';

type Goal = {
  /** What is let go over a container goes into it, and what is let go beside its own comes out. */
  readonly home: Placed | undefined;
  /** In a stack, the shape that it goes before. */
  readonly slot: string | undefined;
};
const settled = (next: Page, going: readonly ThingId[], { home, slot }: Goal): Page => {
  const put = rehomed(next, going, home?.shape.id);
  if (home?.shape.stack === undefined) return put;
  // What floats stands where it is let go, and in front of what it stood in front of
  const queued = put.things.filter(
    (thing) => going.includes(thing.id) && !(thing.kind === 'shape' && thing.floats === true),
  );
  const ids = queued.map(({ id }) => id);
  return ids.length === 0 ? put : slotted(put, ids, home.shape.id, slot);
};

const AXES = ['x', 'y'] as const;
/** Lined up with others, or where that is nearer, as far apart as they are. */
function putInRow(box: Box, others: readonly Box[], onto: Snapped, to: Point, reach: number) {
  const [x, y] = AXES.map((axis) => {
    const even = to[axis] === 0 ? undefined : evenly(box, others, { axis, reach });
    const line = onto[axis];
    return even !== undefined && (line === undefined || Math.abs(even) < Math.abs(line))
      ? even
      : line;
  });
  const there = add(box, { x: x ?? 0, y: y ?? 0 });
  const isOnLine = { x: x === onto.x, y: y === onto.y };
  return {
    x,
    y,
    lines: onto.lines.filter(({ from, to: end }) => isOnLine[from.x === end.x ? 'x' : 'y']),
    spaces: AXES.flatMap((axis) =>
      (axis === 'x' ? x : y) === undefined ? [] : evenGaps({ ...box, ...there }, others, axis),
    ),
  };
}

/** A branch of a mind map at the pointer: it goes with all that comes from it, and can hang on another shape there. */
function branchHeld(still: Scene, [id, ...others]: readonly ThingId[]) {
  const mind = others.length === 0 ? mindOf(still.page, id) : undefined;
  if (mind === undefined || id === undefined || mind.root.id === id) return undefined;
  const { root, all, into } = mind;
  const own = new Set(branchOf(mind, id));
  const isFirst = into.get(id)?.from === root;
  return {
    /** The others stay where they are until it is let go. */
    all: all.map((shape) => shape.id),
    over: (point: Point): Placed | undefined =>
      all
        .flatMap((shape) => (own.has(shape.id) || shape.hidden ? [] : [still.placed.get(shape.id)]))
        .find((placed) => placed !== undefined && isOn(placed, point)),
    /** On the other side of the middle, what comes from it is on its other side too. */
    moved(by: Point): Page {
      const page = moved(still.page, [...own], by);
      const held = all.find((shape) => shape.id === id);
      if (!isFirst || held === undefined) return page;
      const center = middle(held.box).x + by.x;
      if (isLeftOf(root, held) === center < middle(root.box).x) return page;
      return patched(page, [...own], (thing) => {
        if (thing.kind !== 'shape') return thing;
        const { box } = thing;
        return { ...thing, box: { ...box, x: 2 * center - box.x - box.width } };
      });
    },
    hungOn: (page: Page, to: Placed | undefined): Page =>
      (to && hungOn(page, id, to.shape.id)) ?? page,
  };
}

/**
 * Moves what is chosen; with Alt, a copy of it. A press that does not move chooses the thing itself, and with Alt what
 * lies under the chosen one.
 */
export function moving({ editor, guide }: DragTools, from: Pressed, id: ThingId): Drag {
  const before = editor.selection();
  const isChosen = before.includes(id);
  if (!isChosen) editor.select(chosenBy(editor.scene(), before, id, { adds: from.shift }));
  const page = editor.page();
  const ids = editor.selection();
  const start = sheetAt(editor, from);
  // Of a chosen cell or column it is the table that goes
  const top = withBranches(page, topmost(page, withTables(editor.scene().family, ids)));
  const box = editor.bounds(top);
  const around = standing(editor.scene(), top);
  const places = guidesSeen(editor);
  const copy = copyOf(page, top, { x: 0, y: 0 }, editor.layer());
  const still = editor.scene();
  const own = withInner(still.family, top);
  const doesFloat = top.every((one) => still.placed.get(one)?.shape.floats === true);
  const branch = branchHeld(still, ids);
  let trunk: Placed | undefined;
  let last: { page: Page; ids: readonly ThingId[] } = { page, ids };
  return {
    move(at) {
      const way = minus(sheetAt(editor, at), start);
      const flat = Math.abs(way.x) > Math.abs(way.y) ? { x: way.x, y: 0 } : { x: 0, y: way.y };
      const to = at.shift ? flat : way;
      const others = at.alt ? around.all : around.others;
      const reach = SNAP / editor.state().view.scale;
      const near = box && !at.mod ? { ...box, ...add(box, to) } : undefined;
      const axes = AXES.filter((axis) => to[axis] !== 0);
      const onto =
        near && putInRow(near, others, snapped(near, others, { reach, places, axes }), to, reach);
      const going = at.alt ? undefined : own;
      if (branch !== undefined && !at.alt) {
        // It goes nowhere but to another place in its map, which finds that itself
        trunk = branch.over(sheetAt(editor, at));
        guide({ home: trunk });
        last = { page: branch.moved(to), ids };
        editor.draft(last.page, branch.all);
        return;
      }
      trunk = undefined;
      const home = containerAt(still, sheetAt(editor, at), going);
      // The squares of a frame begin in its corner, wherever that is
      const corner = home?.shape.squares === undefined ? { x: 0, y: 0 } : home.box;
      const grid = moveOnGrid(minus(box ?? to, corner), to, gridOf(page, at, home?.shape));
      // Something to line up with comes before the grid
      const by = {
        x: onto?.x === undefined ? grid.x : to.x + onto.x,
        y: onto?.y === undefined ? grid.y : to.y + onto.y,
      };
      const slot = home && slotAt(still, home, sheetAt(editor, at), going);
      // A stack finds the place, so there is nothing to line up with
      const isFree = doesFloat || home?.shape.stack === undefined;
      guide(isFree ? { lines: onto?.lines, spaces: onto?.spaces, home } : { home });
      last = at.alt
        ? { page: settled(moved(copy.page, copy.ids, by), copy.ids, { home, slot }), ids: copy.ids }
        : { page: settled(moved(page, top, by), top, { home, slot }), ids };
      editor.draft(last.page, at.alt ? copy.ids : top);
    },
    end(at, hasMoved) {
      guide({});
      if (hasMoved) {
        editor.edit(() => branch?.hungOn(last.page, trunk) ?? last.page, { select: last.ids });
        if (at.alt) noteCopies(editor, top, last.ids);
      } else if (at.alt && !at.shift) {
        const reach = SNAP / editor.state().view.scale;
        const under = beneath(still, start, before, reach);
        editor.select(under === undefined ? before : [under]);
      } else if (at.shift && isChosen) editor.select(before.filter((other) => other !== id));
      else if (isChosen && !at.shift) editor.select([meant(editor.scene(), id, [id]) ?? id]);
    },
    cancel() {
      guide({});
      editor.draft(undefined);
    },
  };
}
