/** Cards in a frame that can become a grid, with a badge that takes no part in it, and a price on one line. */
import { readDrawio, type Diagram } from 'meguri/preact';

const CARDS = [
  ['Green tea', '#d8f3dc', 'x="20" y="20" width="120"'],
  ['Cups', '#ffe8cc', 'x="152" y="20" width="120"'],
  ['Pots', '#dbeafe', 'x="284" y="20" width="120"'],
  ['Tea leaves', '#fde2e4', 'x="20" y="112" width="186"'],
  ['Cakes', '#ede9fe', 'x="218" y="112" width="186"'],
] as const;
const FRAME = 'container=1;collapsible=0;html=1;meguriStack=row;';
const WORDS =
  'text;fillColor=none;strokeColor=none;spacing=0;html=1;meguriWidth=content;meguriHeight=content;';

export const gridded: Diagram = await readDrawio(
  `<mxfile><diagram id="g" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="shop" value="" style="${FRAME}strokeColor=#c4c9d1;meguriWraps=1;meguriGap=12;meguriPadding=20 20 20 20;meguriHeight=content;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="424" height="212" as="geometry"/></mxCell>${CARDS.map(
    ([name, color, place], i) =>
      `<mxCell id="card${String(i)}" value="${name}" style="rounded=1;arcSize=8;fontStyle=1;fillColor=${color};strokeColor=none;fontColor=#1f2937;meguriWidth=fill;meguriLeastWidth=110;whiteSpace=wrap;html=1;" vertex="1" parent="shop"><mxGeometry ${place} height="80" as="geometry"/></mxCell>`,
  ).join(
    '',
  )}<mxCell id="new" value="New" style="ellipse;html=1;fillColor=#b42318;strokeColor=none;fontColor=#ffffff;fontStyle=1;meguriFloats=1;" vertex="1" parent="shop"><mxGeometry x="396" y="-20" width="48" height="48" as="geometry"/></mxCell><mxCell id="price" value="" style="${FRAME}strokeColor=none;fillColor=none;meguriGap=8;meguriAlign=baseline;meguriWidth=content;meguriHeight=content;" vertex="1" parent="1"><mxGeometry x="40" y="300" width="160" height="48" as="geometry"/></mxCell><mxCell id="sum" value="980" style="${WORDS}fontSize=40;fontStyle=1;" vertex="1" parent="price"><mxGeometry width="70" height="48" as="geometry"/></mxCell><mxCell id="unit" value="yen for 100 g" style="${WORDS}fontSize=14;" vertex="1" parent="price"><mxGeometry x="78" y="24" width="82" height="17" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
