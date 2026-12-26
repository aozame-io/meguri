/** Where a real screen lies over the drawing, and what is seen of it. */
import { sameBox } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { cutBox } from '../draw/cutting';
import type { Scene } from '../draw/scene';
import type { Placed } from '../shapes/place';

/** On the screen from the corner of the drawing, before it is turned. */
export function spotOf({ box, rotation }: Placed, { x, y, scale }: View): string {
  const [left, top] = [(box.x - x) * scale, (box.y - y) * scale];
  const [midX, midY] = [box.width / 2, box.height / 2];
  const turn =
    rotation === 0
      ? ''
      : ` translate(${String(midX)}px, ${String(midY)}px) rotate(${String(rotation)}deg) translate(${String(-midX)}px, ${String(-midY)}px)`;
  return `translate(${String(left)}px, ${String(top)}px) scale(${String(scale)})${turn}`;
}
/** What the frames that it lies in leave of it, by their sides. One that is turned is left whole. */
export function cutOf(scene: Scene, id: string, { box, rotation }: Placed): string {
  const left = rotation === 0 ? cutBox(scene, id, box) : box;
  if (left === undefined) return 'inset(50%)';
  if (left === box || sameBox(left, box)) return '';
  const sides = [
    left.y - box.y,
    box.x + box.width - left.x - left.width,
    box.y + box.height - left.y - left.height,
    left.x - box.x,
  ];
  return `inset(${sides.map((side) => `${String(tidy(side))}px`).join(' ')})`;
}
/** Whether any of it may be in sight. A turned box is taken as the circle around it. */
export function isNear({ box, rotation }: Placed, view: View, screen: Size): boolean {
  const { scale } = view;
  const out = rotation === 0 ? 0 : Math.hypot(box.width, box.height) / 2;
  const [left, top] = [(box.x - out - view.x) * scale, (box.y - out - view.y) * scale];
  return (
    left < screen.width &&
    top < screen.height &&
    left + (box.width + 2 * out) * scale > 0 &&
    top + (box.height + 2 * out) * scale > 0
  );
}
