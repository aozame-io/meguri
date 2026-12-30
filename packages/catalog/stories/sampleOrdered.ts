/** The parts of an app in a container that finds their places. In the file they all stand on each other. */
import { readDiagram } from 'meguri/preact';

const PARTS = ['App', 'Login', 'Orders', 'Search', 'Database'];
const JOINS = [
  ['App', 'Login'],
  ['App', 'Orders'],
  ['App', 'Search'],
  ['Orders', 'Database'],
];
export const unordered = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'page',
        name: 'Parts',
        things: [
          { kind: 'layer', id: 'layer' },
          {
            kind: 'shape',
            id: 'home',
            parent: 'layer',
            shape: 'swimlane',
            text: 'Parts',
            box: [60, 60, 200, 160],
            container: true,
          },
          ...PARTS.map((text) => ({
            kind: 'shape',
            id: text,
            parent: 'home',
            shape: 'rectangle',
            text,
            box: [40, 60, 100, 40],
            look: { fill: '#e7f5ff', stroke: '#1971c2', rounded: true },
          })),
          ...JOINS.map(([from, to]) => ({
            kind: 'line',
            id: `${String(from)} ${String(to)}`,
            parent: 'home',
            from: { thing: from },
            to: { thing: to },
          })),
        ],
      },
    ],
  }),
);
