/** Lanes side by side, with the steps of one flow going down through all of them. */
import type { Box } from '../canvas/geometry';
import type { Measure } from '../draw/text';
import { flowDown } from '../layout/layered';
import { TEXT_LOOK } from '../model';
import { roomOf, type Size } from './sizes';
import type { Sketch } from './sketch';

const PAD = 20;
/** Between two steps beside each other. */
const GAP = 30;

type Row = readonly { readonly size: Size }[];
const wide = (row: Row): number => row.reduce((sum, { size }) => sum + size.width + GAP, -GAP);

/** The places of all in what they lie in, below a title of the height `title`. */
export function lanesOf(sketch: Sketch, measure: Measure, title: number): Map<string, Box> {
  const numbers = new Map(sketch.nodes.map(({ id }, i) => [id, i]));
  const sizes = sketch.nodes.map((node) => roomOf(node, measure));
  const edges = sketch.edges.flatMap(({ from, to }): [number, number][] => {
    const [a, b] = [numbers.get(from), numbers.get(to)];
    return a === undefined || b === undefined || a === b ? [] : [[a, b]];
  });
  const middles = flowDown({ nodes: sizes, edges, between: sketch.between ?? 50 });
  const top = Math.min(...middles.map(({ y }, i) => y - (sizes[i]?.height ?? 0) / 2));
  const bottom = Math.max(...middles.map(({ y }, i) => y + (sizes[i]?.height ?? 0) / 2));
  const boxes = new Map<string, Box>();
  let x = 0;
  sketch.groups.forEach(({ id: lane, label }) => {
    const rows = new Map<
      number,
      { readonly id: string; readonly x: number; readonly size: Size }[]
    >();
    sketch.nodes.forEach(({ id, group }, i) => {
      const [at, size] = [middles[i], sizes[i]];
      if (group !== lane || at === undefined || size === undefined) return;
      const y = Math.round(at.y);
      rows.set(y, [...(rows.get(y) ?? []), { id, x: at.x, size }]);
    });
    const width = Math.ceil(
      Math.max(
        120,
        measure(label, { ...TEXT_LOOK, bold: true }) + 20,
        ...[...rows.values()].map((row) => wide(row) + 2 * PAD),
      ),
    );
    boxes.set(lane, { x, y: 0, width, height: Math.ceil(bottom - top) + title + 2 * PAD });
    rows.forEach((row, y) => {
      let left = (width - wide(row)) / 2;
      row
        .toSorted((a, b) => a.x - b.x)
        .forEach(({ id, size }) => {
          const down = y - top - size.height / 2 + title + PAD;
          boxes.set(id, { x: Math.round(left), y: Math.round(down), ...size });
          left += size.width + GAP;
        });
    });
    x += width;
  });
  return boxes;
}
