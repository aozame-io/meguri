/** Rooms and the switches they are wired to, for the diagram editor: the lines cross on their way. */
import { readDrawio } from 'meguri/preact';

const box = (id: string, x: number, y: number): string =>
  `<mxCell id="${id}" value="${id}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="120" height="50" as="geometry"/></mxCell>`;
const wire = (from: string, to: string, more = ''): string =>
  `<mxCell id="${from}-${to}" style="edgeStyle=orthogonalEdgeStyle;endArrow=none;html=1;${more}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const wired = await readDrawio(
  `<mxfile><diagram id="w" name="Wiring"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box('Power', 190, 20),
    box('Ground', 190, 360),
    wire('Power', 'Ground'),
    ...['Kitchen', 'Hall', 'Study'].flatMap((room, i) => [
      box(room, 40, 120 + i * 80),
      box(`Switch ${String(i + 1)}`, 340, 120 + i * 80),
      wire(room, `Switch ${String(i + 1)}`, i === 0 ? 'jumpStyle=arc;jumpSize=12;' : ''),
    ]),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
