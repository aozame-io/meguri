/** Cards whose lines and corners are not the usual ones. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [text: string, style: string];
const ROUND = 'rounded=1;absoluteArcSize=1;arcSize=40;';
const CELLS: readonly Cell[] = [
  ['Inside', `${ROUND}meguriLinePlace=inside;`],
  ['Outside', `${ROUND}meguriLinePlace=outside;`],
  ['One side', 'strokeColor=#e07a5f;meguriLinePlace=inside;meguriLineSides=0 0 6 0;'],
  ['Pointed', 'meguriLineCorners=miter;'],
  ['Round dashes', `${ROUND}dashed=1;fixDash=1;dashPattern=0.1 12;meguriLineEnds=round;`],
  [
    'Two corners',
    `${ROUND}meguriRadiusTopLeft=40;meguriRadiusTopRight=0;meguriRadiusBottomRight=40;meguriRadiusBottomLeft=0;`,
  ],
  ['Smooth', 'rounded=1;absoluteArcSize=1;arcSize=70;meguriCornerSmooth=0.8;'],
  ['Last', ROUND],
];
const cell = ([text, style]: Cell, i: number): string =>
  `<mxCell id="${text}" value="${text}" style="html=1;fillColor=#eef2ff;strokeColor=#3a5a98;strokeWidth=6;fontSize=14;${style}" vertex="1" parent="1"><mxGeometry x="${String(40 + (i % 4) * 135)}" y="${String(40 + Math.floor(i / 4) * 130)}" width="110" height="100" as="geometry"/></mxCell>`;

export const borders: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Lines"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(cell).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
