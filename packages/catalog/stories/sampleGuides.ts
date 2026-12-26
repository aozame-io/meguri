/** A phone with rows and squares to lay it out by, and guide lines across the page. */
import { readDrawio, type Diagram } from 'meguri/preact';

const frame = (id: string, x: number, style: string): string =>
  `<mxCell id="${id}" value="" style="container=1;collapsible=0;strokeColor=#c4c9d1;whiteSpace=wrap;html=1;${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="40" width="240" height="320" as="geometry"/></mxCell>`;
const card = (id: string, home: string, place: string): string =>
  `<mxCell id="${id}" value="${id}" style="rounded=1;absoluteArcSize=1;arcSize=16;html=1;fillColor=#e0e7ff;strokeColor=none;" vertex="1" parent="${home}"><mxGeometry ${place} as="geometry"/></mxCell>`;

const drawn = await readDrawio(
  `<mxfile><diagram id="p" name="Phone"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    frame('list', 40, 'meguriRows=4 16 24;'),
    card('Tea', 'list', 'x="24" y="24" width="192" height="56"'),
    card('Coffee', 'list', 'x="24" y="96" width="192" height="56"'),
    frame('board', 340, 'meguriSquares=20;'),
    card('Photo', 'board', 'x="20" y="40" width="120" height="100"'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
const [page] = drawn.pages;
if (page === undefined) throw new Error('no page');
export const guides: Diagram = {
  ...drawn,
  pages: [{ ...page, guides: { x: [64, 256], y: [64] } }],
};
