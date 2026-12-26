/** A leaf of lines, to make shapes of them. */
import { readDiagram } from 'meguri/preact';

type Spot = readonly [x: number, y: number];
type Knot = { at: Spot; before?: Spot; after?: Spot };
const form = (
  id: string,
  box: readonly number[],
  way: { knots: readonly Knot[]; closed?: boolean },
  look: object,
): object => ({ kind: 'shape', id, parent: 'layer', box, way, look });

const GREEN = '#2d6a4f';
const things = [
  { kind: 'layer', id: 'layer' },
  form(
    'leaf',
    [100, 60, 260, 160],
    {
      closed: true,
      knots: [
        { at: [0, 1], after: [0, 0.3] },
        { at: [1, 0], before: [0.4, 0], after: [1, 0.7] },
      ],
    },
    { stroke: GREEN, strokeWidth: 3, fill: '#b7e4c7' },
  ),
  form(
    'vein',
    [40, 100, 260, 160],
    {
      knots: [
        { at: [0, 1], after: [0.3, 0.8] },
        { at: [1, 0], before: [0.7, 0.4] },
      ],
    },
    { stroke: GREEN, strokeWidth: 14, fill: null, dash: [2, 1.6], border: { cap: 'round' } },
  ),
];

/** The vein lies over the leaf. */
export const leaf = await readDiagram(
  JSON.stringify({ type: 'meguri', version: 1, pages: [{ id: 'leaf', name: 'Leaf', things }] }),
);
