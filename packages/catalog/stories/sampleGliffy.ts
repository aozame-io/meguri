/** A drawing as a file of Gliffy has it, for the diagram editor. */
import { readDiagram } from 'meguri/preact';

type Look = { tid: string; fillColor: string };
const shape = (id: number, name: string, [x, y]: readonly [number, number], look: Look) => ({
  x,
  y,
  id,
  width: 140,
  height: 80,
  rotation: 0,
  uid: null,
  order: id,
  graphic: {
    type: 'Shape',
    Shape: {
      ...look,
      tid: `com.gliffy.stencil.${look.tid}.basic_v1`,
      strokeColor: '#5b4636',
      strokeWidth: 2,
    },
  },
  children: [
    {
      id: id + 100,
      graphic: {
        type: 'Text',
        Text: { valign: 'middle', html: `<p style="text-align:center;">${name}</p>` },
      },
    },
  ],
});
const line = (
  id: number,
  [from, to]: readonly [number, number],
  [x, y]: readonly [number, number],
  controlPath: readonly (readonly [number, number])[],
) => ({
  x,
  y,
  id,
  order: id,
  constraints: {
    startConstraint: {
      type: 'StartPositionConstraint',
      StartPositionConstraint: { nodeId: from, px: 1, py: 0.5 },
    },
    endConstraint: {
      type: 'EndPositionConstraint',
      EndPositionConstraint: { nodeId: to, px: 0, py: 0.5 },
    },
  },
  graphic: {
    type: 'Line',
    Line: { strokeColor: '#5b4636', strokeWidth: 2, endArrow: 2, ortho: true, controlPath },
  },
});

export const bakery = await readDiagram(
  JSON.stringify({
    contentType: 'application/gliffy+json',
    metadata: { title: 'Bakery' },
    stage: {
      objects: [
        shape(1, 'Dough', [40, 140], { tid: 'round_rectangle', fillColor: '#fdebd8' }),
        shape(2, 'Sweet?', [260, 140], { tid: 'diamond', fillColor: '#fff6d6' }),
        shape(3, 'Fill with jam', [500, 40], { tid: 'rectangle', fillColor: '#fbdcdc' }),
        shape(4, 'Sprinkle salt', [500, 240], { tid: 'rectangle', fillColor: '#e3eefb' }),
        line(
          5,
          [1, 2],
          [180, 180],
          [
            [0, 0],
            [80, 0],
          ],
        ),
        line(
          6,
          [2, 3],
          [400, 180],
          [
            [0, 0],
            [50, 0],
            [50, -100],
            [100, -100],
          ],
        ),
        line(
          7,
          [2, 4],
          [400, 180],
          [
            [0, 0],
            [50, 0],
            [50, 100],
            [100, 100],
          ],
        ),
      ],
    },
  }),
);
