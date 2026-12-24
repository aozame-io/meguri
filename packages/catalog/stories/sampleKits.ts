/** Kits, for the diagram editor: the parts of a team, and a screen that was made with an older version of them. */
import { readDiagram, type Diagram, type KitSource } from 'meguri/preact';

type Box = readonly [x: number, y: number, width: number, height: number];
const inset = { top: 8, right: 12, bottom: 8, left: 12 };
const shape = (id: string, text: string, box: Box, more: object): object => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  text,
  box,
  ...more,
});
const button = (id: string, text: string, box: Box, color: string, more: object): object =>
  shape(id, text, box, {
    look: { fill: color, stroke: color, rounded: true },
    textLook: { size: 14, bold: true, color: '#ffffff' },
    ...more,
  });
const note = (id: string, text: string, box: Box, color: string, more: object): object =>
  shape(id, text, box, {
    look: { fill: '#f3f6fb', stroke: color },
    textLook: { size: 13, align: 'left', inset },
    ...more,
  });
const LAYER = { kind: 'layer', id: 'layer' };

/** The parts as they are with that color. */
const parts = (color: string) => ({
  styles: { colors: [{ id: 'main', name: 'Main', color }] },
  things: [
    button('button', 'Button', [40, 40, 120, 40], color, {
      component: { name: 'Button' },
      styled: { fill: 'main', stroke: 'main' },
    }),
    note('note', 'Something to know', [40, 110, 280, 56], color, {
      component: { name: 'Note' },
      styled: { stroke: 'main' },
    }),
  ],
});
const read = (id: string, things: readonly object[], more: object): Promise<Diagram> =>
  readDiagram(
    JSON.stringify({
      type: 'meguri',
      version: 1,
      pages: [{ id, name: 'Page 1', things: [LAYER, ...things] }],
      ...more,
    }),
  );

const { styles, things: newer } = parts('#1f5fbf');
export const kits: readonly KitSource[] = [
  { id: 'team', name: 'Team parts', diagram: await read('parts', newer, { styles }) },
];

const OLD = '#1e7a3c';
const FILLED = { copyOf: 'team/button', styled: { fill: 'team/main', stroke: 'team/main' } };
const EDGED = { copyOf: 'team/note', styled: { stroke: 'team/main' } };
export const signUp: Diagram = await read(
  'sign-up',
  [
    shape('title', 'Join the workshop', [80, 60, 280, 32], {
      look: { fill: null, stroke: null },
      textLook: { size: 20, bold: true, align: 'left' },
    }),
    note('when', 'Saturday, 10 to 12', [80, 110, 280, 56], OLD, EDGED),
    button('join', 'Join', [80, 190, 120, 40], OLD, FILLED),
    button('ask', 'Ask first', [220, 190, 140, 40], OLD, FILLED),
  ],
  { kits: [{ id: 'team', name: 'Team parts', ...parts(OLD) }] },
);
