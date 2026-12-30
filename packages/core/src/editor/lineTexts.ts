/** Further texts on a line, beside its own: what stands at its ends, such as `1` and `0..*`, or anywhere along it. */
import type { ThingId } from '../brands';
import { distance, type Point } from '../canvas/geometry';
import type { Laid } from '../draw/scene';
import { newLineText } from '../file/fresh';
import { textPlace } from '../lines/bends';
import { pointAlong } from '../lines/route';
import type { Shape } from '../model';
import { textSpot } from './bending';
import type { Editor } from './editor';
import { inserted } from './edits';

export type LineSpot = 'start' | 'middle' | 'end';

/** From an end of the line to the middle of the text there, and from the line to that: in pixels. */
const FROM_END = 30;
const BESIDE = { across: 12, down: 18 } as const;
/** A double click this far from the text of a line is for another one. */
const APART = 40;

/** Where along the line, from -1 to 1, and how far beside it, so that neither an arrow nor the line is covered. */
function placeAt({ points }: Laid, spot: Exclude<LineSpot, 'middle'>): Point {
  const long = points.reduce((sum, point, i) => sum + distance(point, points[i - 1] ?? point), 0);
  const part = long === 0 ? 0 : Math.min(0.25, FROM_END / long);
  const along = spot === 'start' ? part : 1 - part;
  const { to } = pointAlong(points, along);
  const beside = Math.abs(to.x) * BESIDE.across + Math.abs(to.y) * BESIDE.down;
  return { x: along * 2 - 1, y: beside };
}

/**
 * A new text on a line and what is first written in it are one step to go back: between them it is empty, and an empty one
 * could neither be seen nor found.
 */
export const firstWriting = (id: string): string => `first writing ${id}`;

export function lineTextCommands(editor: Editor, show: () => void) {
  const add = (line: ThingId, placed: Point): void => {
    const text: Shape = { ...newLineText(line), placed };
    editor.edit((page) => inserted(page, [text]), {
      select: [text.id],
      group: firstWriting(text.id),
    });
    show();
    editor.set({ typing: text.id });
  };
  return {
    /** Writes at a place of the line: its own text in the middle, and a further one where there is one already. */
    writeOnLine(id: ThingId, spot: LineSpot): void {
      const laid = editor.scene().lines.get(id);
      if (laid === undefined || editor.state().fixed) return;
      if (spot !== 'middle') add(id, placeAt(laid, spot));
      else if (laid.line.text.length === 0) editor.set({ typing: id });
      else add(id, { x: 0, y: BESIDE.down });
    },
    /** Another text at that point of the line. `false` when it has none yet, or that is where its own stands. */
    writeOnLineAt(id: ThingId, at: Point): boolean {
      const laid = editor.scene().lines.get(id);
      if (laid === undefined || laid.line.text.length === 0) return false;
      if (distance(textSpot(laid), at) < APART) return false;
      add(id, { x: textPlace(laid.points, at, 0).textAt.x, y: 0 });
      return true;
    },
  };
}
