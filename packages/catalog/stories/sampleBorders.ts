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

const drawing = (cells: readonly Cell[]): Promise<Diagram> =>
  readDrawio(
    `<mxfile><diagram id="p" name="Lines"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.map(cell).join('')}</root></mxGraphModel></diagram></mxfile>`,
  );
export const borders: Diagram = await drawing(CELLS);

const DAWN = '0:#ff5f6d 0.5:#ffc371 1:#7b61ff';
/** Lines in several colors. */
export const lines: Diagram = await drawing([
  ['Gradient', `${ROUND}strokeWidth=10;meguriLinePaints=linear a135 ${DAWN};`],
  ['Around', 'ellipse;strokeWidth=12;meguriLinePaints=conic 0:#ff5f6d 0.5:#2ec4b6 1:#ff5f6d;'],
  [
    'Inside',
    `${ROUND}strokeWidth=12;meguriLinePlace=inside;meguriLinePaints=lines a45 g8 s4 0:#ffd166;`,
  ],
  [
    'Outside',
    'rhombus;strokeWidth=8;meguriLinePlace=outside;meguriLinePaints=radial 0:#ffd166 1:#e71d36;',
  ],
  [
    'Dashes',
    `${ROUND}strokeWidth=6;dashed=1;fixDash=1;dashPattern=18 8 2 8;meguriLinePaints=linear a90 ${DAWN};`,
  ],
  [
    'Sides',
    'meguriLinePlace=inside;meguriLineSides=0 0 12 12;meguriLinePaints=linear a90 0:#2ec4b6 1:#7b61ff;',
  ],
  [
    'Two',
    `${ROUND}strokeWidth=12;meguriLinePaints=linear a180 0:#2ec4b6 1:#1d3557|dots g8 s3 0:#ffffff;`,
  ],
  ['Last', `${ROUND}strokeWidth=10;meguriLinePaints=linear a45 ${DAWN};`],
]);

/** Lines as from a hand. */
export const handLines: Diagram = await drawing([
  ['Ink', `${ROUND}meguriLineBrush=ink;`],
  ['Pencil', 'meguriLineBrush=pencil;'],
  ['Dry brush', `${ROUND}strokeWidth=12;meguriLineBrush=dry;`],
  ['Chalk', 'ellipse;strokeWidth=9;meguriLineBrush=chalk;'],
  ['Spray', `${ROUND}strokeWidth=10;meguriLineBrush=spray;`],
  ['Beads', `${ROUND}strokeWidth=8;meguriLineBrush=beads;`],
  ['Thin ends', 'ellipse;strokeWidth=10;meguriLineWidths=0 0.1 0.5 1 1 0.1;'],
  ['Wavering', `${ROUND}strokeWidth=4;meguriLineWaver=3 24;`],
]);
