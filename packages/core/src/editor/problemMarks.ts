/** The signs on what the app says is wrong in a workflow, in the same size at every zoom. */
import { ThingId, sure } from '../brands';
import { add, middle, turned, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import type { Scene } from '../draw/scene';
import type { WorkflowProblem } from '../workflow/workflow';
import { textSpot } from './bending';
import type { OverlayOptions } from './overlay';

/** From the corner of a shape, where its handles are. */
const IN = 14;
/** On the upper edge of a shape, or over the middle of a line. */
function spotOf(scene: Scene, id: ThingId, scale: number): Point | undefined {
  const placed = scene.placed.get(id);
  if (placed !== undefined) {
    const { box, rotation } = placed;
    return turned(add(box, { x: box.width - IN / scale, y: 0 }), middle(box), rotation);
  }
  const laid = scene.lines.get(id);
  if (laid === undefined) return undefined;
  const { line } = laid;
  // Over its text, which it would hide
  const up = line.text.length === 0 ? 0 : line.textLook.size / 2 + 8 / scale;
  return add(textSpot(laid), { x: 0, y: -up });
}

/** What the problems are about. An app names its steps and lines by the ids that they have in the drawing. */
export const placesOf = (problems: readonly WorkflowProblem[]): ThingId[] =>
  problems.flatMap(({ on }) => (on === undefined ? [] : [sure(ThingId, on)]));
export function problemMarks({ scene, view, seen, problems = [] }: OverlayOptions): Mark[] {
  return [...new Set(problems)].filter(seen).flatMap((id) => {
    const spot = spotOf(scene, id, view.scale);
    if (spot === undefined) return [];
    const { x, y } = toScreen(view, spot);
    return [
      mark('path', {
        d: 'M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0 Z M-1 -4.5 H1 V1 H-1 Z M-1 2.5 H1 V4.5 H-1 Z',
        'fill-rule': 'evenodd',
        'data-part': 'problem',
        'data-on': id,
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      }),
    ];
  });
}
