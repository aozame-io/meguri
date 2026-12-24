/** Forms drawn with the pen, for the diagram editor: a cup of tea. */
import { readDiagram } from 'meguri/preact';

type Spot = readonly [x: number, y: number];
type Knot = { at: Spot; before?: Spot; after?: Spot };
/** A form by its points, as parts of the box that it takes up. */
const form = (
  id: string,
  box: readonly number[],
  knots: readonly Knot[],
  look: object,
  more: object = {},
): object => ({ kind: 'shape', id, parent: 'layer', box, way: { knots, ...more }, look });

const INK = { stroke: '#5b4636', strokeWidth: 3 };
const steam = (id: string, x: number): object =>
  form(
    id,
    [x, 40, 24, 70],
    [
      { at: [0.5, 1], after: [-0.17, 0.75] },
      { at: [0.5, 0.5], before: [1.17, 0.75], after: [-0.17, 0.25] },
      { at: [0.5, 0], before: [1.17, 0.25] },
    ],
    { fill: null, stroke: '#b9a99a', strokeWidth: 3 },
  );

const things = [
  { kind: 'layer', id: 'layer' },
  form(
    'saucer',
    [60, 290, 320, 40],
    [
      { at: [0, 0], after: [0.2, 0] },
      { at: [1, 0], before: [0.8, 0], after: [0.9, 1] },
      { at: [0.65, 1], before: [0.8, 1], after: [0.5, 1] },
      { at: [0.35, 1], before: [0.4, 1], after: [0.2, 1] },
    ],
    { ...INK, fill: '#f6d9b8' },
    { closed: true },
  ),
  form(
    'handle',
    [290, 160, 80, 90],
    [
      { at: [0, 0.05], after: [0.7, -0.1] },
      { at: [1, 0.4], before: [1, 0.1], after: [1, 0.75] },
      { at: [0, 1], before: [0.6, 1] },
    ],
    { ...INK, fill: null, strokeWidth: 10 },
  ),
  form(
    'cup',
    [120, 140, 180, 150],
    [
      { at: [0, 0], before: [0, 0.6] },
      { at: [1, 0], after: [1, 0.6] },
      { at: [0.7, 1], before: [0.9, 1] },
      { at: [0.3, 1], after: [0.1, 1] },
    ],
    { ...INK, fill: '#7fb8a4' },
    { closed: true },
  ),
  steam('left', 160),
  steam('middle', 200),
  steam('right', 240),
];

/** The cup, and what belongs to it. */
export const cup = await readDiagram(
  JSON.stringify({ type: 'meguri', version: 1, pages: [{ id: 'cup', name: 'Page 1', things }] }),
);
