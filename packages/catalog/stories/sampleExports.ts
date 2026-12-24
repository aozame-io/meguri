/** A sign and a banner that are handed over as pictures, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const HOLDS = 'container=1;collapsible=0;rounded=1;absoluteArcSize=1;strokeColor=none;';
const INSIDE = 'strokeColor=none;whiteSpace=wrap;html=1;';
type Box = readonly [x: number, y: number, width: number, height: number];
type Cell = readonly [id: string, parent: string, text: string, style: string, box: Box];
const CELLS: readonly Cell[] = [
  [
    'sign',
    '1',
    '',
    `${HOLDS}arcSize=48;fillColor=#1e7a3c;meguriTitle=sign;meguriExport=png 1,png 2,svg;`,
    [40, 40, 128, 128],
  ],
  ['leaf', 'sign', '', `shape=ellipse;${INSIDE}fillColor=#d8f0dc;`, [32, 24, 64, 80]],
  ['vein', 'sign', '', `${INSIDE}fillColor=#1e7a3c;`, [61, 44, 6, 72]],
  [
    'banner',
    '1',
    '',
    `${HOLDS}arcSize=24;fillColor=#d8f0dc;meguriTitle=banner;meguriClip=1;meguriExport=png 2;`,
    [208, 40, 360, 128],
  ],
  ['hill', 'banner', '', `shape=ellipse;${INSIDE}fillColor=#8cc79b;`, [200, 60, 240, 160]],
  [
    'words',
    'banner',
    'Fresh from the field',
    `text;fillColor=none;align=left;fontSize=20;fontStyle=1;fontColor=#14532d;${INSIDE}`,
    [20, 20, 240, 32],
  ],
];

export const signs: Diagram = await readDrawio(
  `<mxfile><diagram id="e" name="Signs"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, parent, text, style, box]) => {
      const [x, y, width, height] = box.map(String);
      return `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
    },
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
