/** A ticket, for the diagram editor: what is to be cut out of it lies on it. */
import { readDrawio, type Diagram } from 'meguri/preact';

const HOLE = 'ellipse;html=1;fillColor=#ffffff;strokeColor=#b45309;';
const cell = (id: string, text: string, style: string, box: readonly number[]): string => {
  const [x, y, width, height] = box.map(String);
  return `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
};
const cells = [
  cell(
    'ticket',
    'Admit one',
    'rounded=1;absoluteArcSize=1;arcSize=24;html=1;fillColor=#fde68a;strokeColor=#b45309;fontSize=24;fontStyle=1;fontColor=#78350f;spacingRight=80;shadow=1;shadowOffsetX=0;shadowOffsetY=4;shadowBlur=10;',
    [80, 80, 360, 160],
  ),
  cell('left', '', HOLE, [60, 140, 40, 40]),
  cell('right', '', HOLE, [420, 140, 40, 40]),
  ...[92, 122, 152, 182, 212].map((y, i) => cell(`hole-${String(i)}`, '', HOLE, [340, y, 16, 16])),
];

export const ticket: Diagram = await readDrawio(
  `<mxfile><diagram id="t" name="Ticket"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
