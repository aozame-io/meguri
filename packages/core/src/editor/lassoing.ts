/** A loop drawn by hand around things, or around points of a form, which chooses them. */
import type { ThingId } from '../brands';
import { middle, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { framed, without } from '../canvas/selection';
import { boundsOf } from '../draw/scene';
import { spotOf } from '../shapes/tables';
import { sheetAt, type DragTools } from './drags';
import { meant } from './picking';
import { shapedIn, type ShapeCommands } from './shaping';

/** Whether a point lies in a loop, whose end is joined to its beginning. */
export function isInLoop(loop: readonly Point[], { x, y }: Point): boolean {
  const crossed = loop.filter((a, i) => {
    const b = loop[(i + 1) % loop.length] ?? a;
    if (a.y > y === b.y > y) return false;
    return x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
  });
  return crossed.length % 2 === 1;
}

/** Shift adds to what is chosen, and with Alt too it takes away. */
export function lassoAt(
  { editor, guide }: DragTools,
  commands: ShapeCommands,
  from: Pressed,
): Drag {
  const scene = editor.scene();
  const shaped = shapedIn(editor);
  const [before, knots] = [editor.selection(), shaped?.chosen ?? []];
  const loop: Point[] = [sheetAt(editor, from)];
  /** Those whose middle lies in it. */
  const inside = (): ThingId[] => {
    const found = scene.order.flatMap((thing) => {
      if (thing.kind === 'layer' || spotOf(scene.family, thing) !== undefined) return [];
      const box = boundsOf(scene, thing.id);
      if (box === undefined || !isInLoop(loop, middle(box))) return [];
      return meant(scene, thing.id, []) ?? [];
    });
    return [...new Set(found)];
  };
  const choose = (at: Pressed): void => {
    if (shaped === undefined) {
      const found = inside();
      editor.select(at.alt && at.shift ? without(before, found) : framed(before, found, at.shift));
      return;
    }
    const found = shaped.way.knots.flatMap((knot, i) => (isInLoop(loop, knot.at) ? [i] : []));
    const others = at.shift ? knots.filter((knot) => !found.includes(knot)) : [];
    commands.chooseKnots(at.shift && at.alt ? others : [...others, ...found]);
  };
  return {
    move(at) {
      loop.push(sheetAt(editor, at));
      choose(at);
      guide({ trail: { points: [...loop] } });
    },
    end(at, hasMoved) {
      guide({});
      if (!hasMoved && !at.shift) {
        if (shaped === undefined) editor.select([]);
        else commands.chooseKnots([]);
      }
      editor.set({ tool: 'select' });
    },
    cancel() {
      guide({});
      if (shaped === undefined) editor.select(before);
      else commands.chooseKnots(knots);
    },
  };
}
