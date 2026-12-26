/** Slides for the diagram editor: a short talk about a garden on a roof. */
import { readDiagram, type Diagram } from 'meguri/preact';

type Box = readonly [x: number, y: number, width: number, height: number];
const INK = '#20352b';
const words = (
  id: string,
  slot: string,
  text: string,
  box: Box,
  look: Readonly<Record<string, unknown>>,
): object => ({
  kind: 'shape',
  id,
  parent: 'l',
  slot,
  text,
  box,
  shape: 'text',
  look: { fill: null, stroke: null },
  textLook: { align: 'left', color: INK, inset: { top: 6, right: 6, bottom: 6, left: 6 }, ...look },
});
const bed = (id: string, text: string, fill: string, box: Box, link?: string): object => ({
  kind: 'shape',
  id,
  parent: 'l',
  text,
  box,
  shape: 'rectangle',
  link,
  look: { fill, stroke: null, rounded: true },
  textLook: { size: 26, bold: true, color: INK },
});
const slide = (id: string, name: string, background: string, things: readonly object[]) => ({
  id,
  name,
  grid: false,
  background,
  slide: { width: 1280, height: 720 },
  things: [{ kind: 'layer', id: 'l' }, ...things],
});
const TITLE = { size: 44, bold: true };
const NOTE = { size: 24, align: 'center', valign: 'top' };
const TEXT = { size: 28, valign: 'top', lineHeight: 1.5 };

export const talk: Diagram = await readDiagram(
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [
      slide('s1', 'Slide 1', '#dff0dc', [
        words('t1', 'title', 'A garden on the roof', [90, 173, 1100, 216], {
          size: 72,
          bold: true,
          valign: 'bottom',
        }),
        words('u1', 'subtitle', 'What we grew in a year', [90, 410, 1100, 115], {
          size: 32,
          valign: 'top',
        }),
      ]),
      slide('s2', 'Slide 2', '#ffffff', [
        words('t2', 'title', 'Three beds, three seasons', [90, 50, 1100, 101], TITLE),
        bed('b1', 'Peas in spring', '#cfe8c6', [90, 200, 340, 300]),
        bed('b2', 'Tomatoes in summer', '#f6cfc0', [470, 200, 340, 300]),
        bed('b3', 'Kale in autumn', '#c5dcef', [850, 200, 340, 300], 'data:page/id,s3'),
        words('n1', 'body', 'Sown in March', [90, 520, 340, 80], NOTE),
        words('n2', 'body', 'Under glass until May', [470, 520, 340, 80], NOTE),
        words('n3', 'body', 'Sweeter after a frost', [850, 520, 340, 80], NOTE),
      ]),
      slide('s3', 'Slide 3', '#ffffff', [
        words('t3', 'title', 'What comes next', [90, 50, 1100, 101], TITLE),
        words(
          'w3',
          'body',
          'A barrel for the rain\nTwo more beds by the stairs\nLunch up there on Fridays',
          [90, 180, 1100, 475],
          TEXT,
        ),
      ]),
    ],
  }),
);
