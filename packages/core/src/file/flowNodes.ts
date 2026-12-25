/** Which shapes of a drawing are the screens and branches of a flow, and which only stand on one, as a button does. */
import { holdsBox } from '../canvas/geometry';
import type { Shape } from '../model';

const area = ({ box }: Shape): number => box.width * box.height;
const isOn = (shape: Shape, other: Shape): boolean =>
  shape !== other && area(other) > area(shape) && holdsBox(other.box, shape.box);

/** The one that the shape stands on; the smallest, when they lie in each other. */
export const nodeUnder = (shape: Shape, nodes: readonly Shape[]): Shape | undefined =>
  nodes.filter((node) => isOn(shape, node)).toSorted((a, b) => area(a) - area(b))[0];

/** `isSure` are nodes wherever they are. Of the others, what stands on a node or goes around one is none. */
export function nodesAmong(shapes: readonly Shape[], isSure: (shape: Shape) => boolean): Shape[] {
  const sure = shapes.filter(isSure);
  const found = new Set(sure);
  const others = shapes.filter((shape) => !found.has(shape));
  others
    .toSorted((a, b) => area(b) - area(a))
    .forEach((shape) => {
      if (!sure.some((node) => isOn(node, shape)) && nodeUnder(shape, [...found]) === undefined)
        found.add(shape);
    });
  return shapes.filter((shape) => found.has(shape));
}
