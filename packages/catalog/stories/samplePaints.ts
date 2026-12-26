/** Shapes with gradients and patterns over their fills. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, style: string, fill: string, paints: string];
const ROUND = 'rounded=1;absoluteArcSize=1;arcSize=24;';
const CELLS: readonly Cell[] = [
  ['dawn', ROUND, '#ffd166', 'linear a135 0:#ff5f6d 0.5:#ffc371 1:#7b61ff'],
  ['sun', 'ellipse;', '#ffffff', 'radial 0:#fff3b0 0.6:#ff9f1c 1:#e71d36'],
  ['wheel', 'ellipse;', '#ffffff', 'conic 0:#ff5f6d 0.33:#ffd166 0.66:#2ec4b6 1:#ff5f6d'],
  ['gem', 'rhombus;', '#ffffff', 'diamond 0:#ffffff 1:#3a86ff'],
  ['dots', ROUND, '#d8f3dc', 'dots a45 g12 s4 0:#40916c'],
  ['tile', ROUND, '#e0e7ff', 'checks g14 o0.35 0:#4361ee|linear a180 0:#ffffff:0 1:#4361ee'],
  ['paper', ROUND, '#fff1e6', 'grid g16 s1 0:#e07a5f'],
  ['last', 'shape=hexagon;', '#90e0ef', ''],
];
const cell = ([id, style, fill, paints]: Cell, i: number): string =>
  `<mxCell id="${id}" value="" style="${style}html=1;strokeColor=#33415c;fillColor=${fill};${paints === '' ? '' : `meguriPaints=${paints};`}" vertex="1" parent="1"><mxGeometry x="${String(40 + (i % 4) * 130)}" y="${String(40 + Math.floor(i / 4) * 130)}" width="110" height="110" as="geometry"/></mxCell>`;

export const paints: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Paints"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(cell).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
