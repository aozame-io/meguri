/** The handles of a line: its ends, its corners and its text. */
import type { ThingId } from '../brands';
import { add, distance, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen } from '../canvas/view';
import { bendsOf } from '../lines/bends';
import { textSpot } from './bending';
import { grip } from './grips';
import type { OverlayOptions } from './overlay';

/** A piece shorter than this has no room for a handle between those at its ends, in pixels. */
const ROOM = 24;
export function lineHandles(
  { scene, view, touch }: Pick<OverlayOptions, 'scene' | 'view' | 'touch'>,
  id: ThingId,
): Mark[] {
  const laid = scene.lines.get(id);
  const [first, last] = [laid?.points[0], laid?.points.at(-1)];
  if (laid === undefined || first === undefined || last === undefined) return [];
  const { line, points } = laid;
  const dot = (point: Point, attrs: Mark['attrs'], r: number, part = 'handle'): Mark => {
    const at = toScreen(view, point);
    return grip(at, attrs, touch, mark('circle', { cx: at.x, cy: at.y, r, 'data-part': part }));
  };
  const bends = bendsOf(line, points).flatMap(({ kind, index, point, along }, i) => {
    const [a, b] = [points[index] ?? point, points[index + 1] ?? point];
    if (kind !== 'corner' && distance(a, b) * view.scale < ROOM) return [];
    const cursor = { x: 'ew-resize', y: 'ns-resize', any: 'move' }[along ?? 'any'];
    const attrs = { 'data-bend': i, style: `cursor: ${cursor}` };
    return [dot(point, attrs, 4, kind === 'corner' ? 'handle' : 'bend')];
  });
  // Under the text, which it would hide
  const below = { x: 0, y: line.textLook.size / 2 + 8 / view.scale };
  return [
    ...bends,
    ...(line.text.length === 0
      ? []
      : [dot(add(textSpot(laid), below), { 'data-text': '' }, 4, 'text')]),
    dot(first, { 'data-end': 'from' }, 5),
    dot(last, { 'data-end': 'to' }, 5),
  ];
}
