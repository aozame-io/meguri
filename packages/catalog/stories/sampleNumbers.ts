/** The way of an order, with a number on each step. */
import { readDiagram } from 'meguri/preact';

const LOOK = { fill: '#e7f5ff', stroke: '#1971c2', rounded: true };
const step = (id: string, text: string, x: number, number = ''): object => ({
  kind: 'shape',
  id,
  parent: 'layer',
  shape: 'rectangle',
  text,
  box: [x, 80, 140, 70],
  look: LOOK,
  number,
});
const line = (from: string, to: string, number?: string): object => ({
  kind: 'line',
  id: `${from} ${to}`,
  parent: 'layer',
  from: { thing: from },
  to: { thing: to },
  number,
});

export const counted = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      {
        id: 'page',
        name: 'Order',
        things: [
          { kind: 'layer', id: 'layer' },
          step('order', 'Order', 40),
          step('pay', 'Pay', 280),
          step('send', 'Send', 520, '3b'),
          line('order', 'pay', ''),
        ],
      },
    ],
  }),
);
