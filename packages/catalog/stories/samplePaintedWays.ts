/** Shapes that are joined by lines in several colors, or as from a hand. */
import { readDrawio, type Diagram } from 'meguri/preact';

const SUNSET = 'meguriLinePaints=linear a90 0:#ff5f6d 0.5:#ffc371 1:#7b61ff;';
const WAYS = [
  ['idea', 'Idea', 'Sketch', `strokeWidth=5;${SUNSET}`],
  ['flow', 'Order', 'Kitchen', `strokeWidth=5;dashed=1;meguriLineEnds=round;${SUNSET}`],
  ['chalk', 'Lesson', 'Break', `strokeWidth=7;meguriLineBrush=chalk;${SUNSET}`],
  ['thin', 'Start', 'Finish', 'strokeWidth=9;endArrow=none;meguriLineWidths=0 1 1 0.1;'],
] as const;
const shape = (id: string, text: string, x: number, y: number): string =>
  `<mxCell id="${id}" value="${text}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="96" height="48" as="geometry"/></mxCell>`;

export const paintedWays: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Ways"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${WAYS.map(
    ([id, from, to, look], i) =>
      `${shape(`${id}-from`, from, 40, 40 + i * 104)}${shape(`${id}-to`, to, 360, 40 + i * 104)}<mxCell id="${id}" style="edgeStyle=orthogonalEdgeStyle;curved=1;html=1;${look}" edge="1" parent="1" source="${id}-from" target="${id}-to"><mxGeometry relative="1" as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
