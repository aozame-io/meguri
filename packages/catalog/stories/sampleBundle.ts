/** Two racks with cables that run through a tie, and a tapered arrow. */
import { readDiagram } from 'meguri/preact';

const LOOK = { fill: '#e7f5ff', stroke: '#1971c2', rounded: true };
const COLORS = ['#1971c2', '#2f9e44', '#e8590c', '#9c36b5'];
const port = (id: string, x: number, y: number): object => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  text: id,
  box: [x, y, 90, 36],
  look: LOOK,
});

export const bundled = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'page',
        name: 'Cables',
        things: [
          { kind: 'layer', id: 'layer' },
          ...COLORS.flatMap((_, i) => [
            port(`A${String(i + 1)}`, 40, 40 + i * 60),
            port(`B${String(i + 1)}`, 440, 40 + i * 60),
          ]),
          ...COLORS.map((stroke, i) => ({
            kind: 'line',
            id: `cable ${String(i)}`,
            parent: 'layer',
            from: { thing: `A${String(i + 1)}` },
            to: { thing: `B${String(i + 1)}` },
            ties: ['tie one', 'tie two'],
            lanes: [i, i],
            look: { stroke, strokeWidth: 2 },
          })),
          ...['one', 'two'].map((name, i) => ({
            kind: 'shape',
            id: `tie ${name}`,
            parent: 'layer',
            shape: 'tie',
            box: [220 + i * 120, 133, 10, 30],
            params: { tie: 1, tieSpacing: 6 },
            look: { fill: null, strokeWidth: 3 },
          })),
          port('Many', 40, 320),
          port('Few', 440, 320),
          {
            kind: 'line',
            id: 'funnel',
            parent: 'layer',
            from: { thing: 'Many' },
            to: { thing: 'Few' },
            body: { as: 'taper', start: 24, end: 4 },
            end: { head: 'classic', size: 10, filled: true },
            look: { fill: '#ffd8a8', stroke: '#e8590c' },
          },
        ],
      },
    ],
  }),
);
