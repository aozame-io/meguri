/** What a link makes stand out for a moment. */
import { grow, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';
import type { Scene } from '../draw/scene';
import { cornersOn } from '../shapes/place';

export type Glow = {
  readonly ids: readonly string[];
  readonly color: string;
  readonly opacity: number;
};
/** How far it stands off, in pixels of the screen. */
const OFF = 4;

export const glowMarks = (scene: Scene, view: View, glows: readonly Glow[]): Mark[] =>
  glows.flatMap(({ ids, color, opacity }) => {
    const around = (name: 'polygon' | 'polyline', points: readonly Point[]): Mark =>
      mark(name, {
        points: points
          .map((point) => toScreen(view, point))
          .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' '),
        stroke: color,
        'stroke-opacity': opacity,
        'data-part': 'glow',
      });
    return ids.flatMap((id) => {
      const [placed, line] = [scene.placed.get(id), scene.lines.get(id)];
      if (placed !== undefined)
        return [
          around('polygon', cornersOn({ ...placed, box: grow(placed.box, OFF / view.scale) })),
        ];
      return line === undefined ? [] : [around('polyline', line.points)];
    });
  });
