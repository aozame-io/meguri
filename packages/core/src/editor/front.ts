/**
 * What lies over real screens. They are elements of the page and the drawing is one picture below them, so what stands
 * before a screen in the order of the drawing is drawn once more over it, and only there.
 */
import type { ThingId } from '../brands';
import { grow, overlaps, type Box } from '../canvas/geometry';
import { mark, paint, type Mark } from '../canvas/marks';
import type { View } from '../canvas/view';
import { boundsOf, type Scene } from '../draw/scene';
import { castReach } from '../effects';
import { asRuled, cornersOn } from '../shapes/place';

const SVG = 'http://www.w3.org/2000/svg';
/** For the shadow and the width of a line. */
const EDGE = 16;

const shadeIn = (scene: Scene, id: ThingId): number => {
  const placed = scene.placed.get(id);
  return placed === undefined ? 0 : castReach(asRuled(placed).shape.look);
};

/** The marks of all that stand before one of the screens and may cover some of it. */
function marksOver(scene: Scene, screens: ReadonlySet<string>): Mark[] {
  if (screens.size === 0) return [];
  const below: Box[] = [];
  const found: Mark[] = [];
  scene.order.forEach(({ id }) => {
    const bounds = boundsOf(scene, id);
    if (bounds === undefined) return;
    if (screens.has(id)) below.push(bounds);
    else if (below.some((box) => overlaps(grow(bounds, EDGE + shadeIn(scene, id)), box))) {
      const look = scene.markOf(id);
      if (look !== undefined) found.push(look);
    }
  });
  return found;
}
/** Where there are screens. */
const windows = (scene: Scene, screens: ReadonlySet<ThingId>): Mark[] =>
  [...screens].flatMap((id) => {
    const placed = scene.placed.get(id);
    if (placed === undefined) return [];
    const points = cornersOn(placed).map(({ x, y }) => `${String(x)},${String(y)}`);
    return [mark('polygon', { points: points.join(' ') }, [], id)];
  });

let count = 0;
export function createFront(layer: HTMLElement) {
  const svg = layer.ownerDocument.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'meguri-front');
  svg.setAttribute('aria-hidden', 'true');
  layer.append(svg);
  count += 1;
  const id = `meguri-front-${String(count)}`;
  let last: { scene: Scene; names: string; marks: Mark[] } | undefined;

  return (scene: Scene, { x, y, scale }: View, screens: ReadonlySet<ThingId>): void => {
    const names = JSON.stringify([...screens]);
    if (last?.scene !== scene || last.names !== names) {
      const over = marksOver(scene, screens);
      const marks =
        over.length === 0
          ? []
          : [
              mark('clipPath', { id }, windows(scene, screens)),
              mark('g', { 'clip-path': `url(#${id})` }, over),
            ];
      last = { scene, names, marks };
    }
    const transform = `scale(${String(scale)}) translate(${String(-x)} ${String(-y)})`;
    paint(svg, mark('svg', {}, [mark('g', { transform }, last.marks)]));
  };
}
