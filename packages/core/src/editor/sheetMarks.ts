/** The edges of the sheets of paper that the drawing lies on. */
import type { Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Size, View } from '../canvas/view';
import { boundsOfAll, type Scene } from '../draw/scene';
import { sheetsUnder } from '../sheet';

/** Sheets that are smaller on the screen, in pixels, have no edges between them. */
const SMALL = 12;
const EMPTY = { x: 0, y: 0, width: 0, height: 0 };

function between(count: number, step: number, line: (at: string) => string): string {
  if (step < SMALL) return '';
  return Array.from({ length: count - 1 }, (_, i) => line(String(tidy((i + 1) * step)))).join('');
}
const known = new WeakMap<Scene, Box>();
/** It stays as it is while the drawing only moves by. */
function boundsIn(scene: Scene): Box {
  const box = known.get(scene) ?? boundsOfAll(scene) ?? EMPTY;
  known.set(scene, box);
  return box;
}

export function sheetMarks(paper: Size, scene: Scene, view: View): Mark[] {
  const { x, y, width, height, columns, rows } = sheetsUnder(paper, boundsIn(scene));
  const [left, top] = [(x - view.x) * view.scale, (y - view.y) * view.scale].map(tidy);
  const [wide, high] = [width, height].map((side) => tidy(side * view.scale));
  const [each, tall] = [paper.width * view.scale, paper.height * view.scale];
  const cuts =
    between(columns, each, (at) => `M${at} 0V${String(high)}`) +
    between(rows, tall, (at) => `M0 ${at}H${String(wide)}`);
  return [
    mark(
      'g',
      { transform: `translate(${String(left)} ${String(top)})` },
      [
        mark('rect', { width: wide, height: high, 'data-part': 'sheets' }),
        ...(cuts === '' ? [] : [mark('path', { d: cuts, 'data-part': 'sheet-cuts' })]),
      ],
      'sheets',
    ),
  ];
}
