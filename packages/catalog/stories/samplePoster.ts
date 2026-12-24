/** Room between lines and letters, for the diagram editor: the sign of a tea house. */
import { readDrawio, type Diagram } from 'meguri/preact';

const TEXT = 'text;fillColor=none;strokeColor=none;align=left;spacing=0;whiteSpace=wrap;html=1;';
type Cell = readonly [id: string, text: string, style: string, place: string];
const CELLS: readonly Cell[] = [
  [
    'sign',
    '',
    'rounded=0;fillColor=#f4efe4;strokeColor=none;',
    'x="40" y="40" width="360" height="260"',
  ],
  [
    'over',
    'TEA HOUSE',
    `${TEXT}fontSize=12;fontStyle=1;fontColor=#8a5a2b;meguriLetterSpacing=4;`,
    'x="72" y="72" width="296" height="16"',
  ],
  [
    'title',
    'Slow mornings',
    `${TEXT}fontSize=40;fontStyle=1;fontColor=#2f2a24;meguriLetterSpacing=-1.5;`,
    'x="72" y="96" width="296" height="48"',
  ],
  [
    'words',
    'We open at seven. Take a seat by the window, choose a leaf, and let it stand for as long as you like. Nobody counts the minutes here.',
    `${TEXT}verticalAlign=top;fontSize=14;fontColor=#4d463d;meguriLineHeight=1.7;`,
    'x="72" y="160" width="296" height="110"',
  ],
];

export const poster: Diagram = await readDrawio(
  `<mxfile><diagram id="t" name="Sign"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, text, style, place]) =>
      `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="1"><mxGeometry ${place} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
