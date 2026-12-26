/** What the keyboard does to the size and the turn of the chosen shapes. */
import { boxFromCorner, type Point } from '../canvas/geometry';
import { turnedAround } from '../lines/bends';
import { spotOf } from '../shapes/tables';
import { topmost } from './copies';
import type { Editor } from './editor';
import { placedAt, turnedTo } from './sizes';

/** As small as a shape gets by the keyboard: it can still be seen and pressed. */
const LEAST = 10;

export function sizing(editor: Editor) {
  /** The chosen shapes as they are seen. The cells of a table have no size and no turn of their own. */
  const shapes = () => {
    const { family, placed } = editor.scene();
    const free = editor
      .selection()
      .filter((id) => spotOf(family, family.byId.get(id)) === undefined);
    return topmost(editor.page(), free).flatMap((id) => placed.get(id) ?? []);
  };
  return {
    /** A quarter further around for each chosen shape, in its own place. A line has its ends the other way around. */
    turnQuarter(): void {
      const turns = shapes().map(({ shape, rotation }) => [shape.id, rotation + 90] as const);
      const lines = editor.chosen().flatMap(({ id, kind }) => (kind === 'line' ? id : []));
      if (turns.length === 0 && lines.length === 0) return;
      editor.edit((page) =>
        turnedAround(
          turns.reduce((next, [id, to]) => turnedTo(next, [id], to), page),
          lines,
        ),
      );
    },
    /** Wider and higher by so much. The upper left corner stays. */
    growBy(by: Point): void {
      const boxes = new Map(
        shapes().map(({ shape, box, rotation }) => {
          const size = {
            width: Math.max(Math.min(LEAST, box.width), box.width + by.x),
            height: Math.max(Math.min(LEAST, box.height), box.height + by.y),
          };
          return [shape.id, boxFromCorner(box, rotation, size)] as const;
        }),
      );
      if (boxes.size === 0) return;
      editor.edit((page) => placedAt(page, boxes), {
        group: `size ${[...boxes.keys()].join(' ')}`,
      });
    },
  };
}
