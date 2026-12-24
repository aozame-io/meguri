/** A page of a shop that is laid out by twelve columns. */
import { readDrawio, type Diagram } from 'meguri/preact';

const LOOK = 'rounded=1;absoluteArcSize=1;arcSize=16;whiteSpace=wrap;html=1;';
/** Twelve columns of 32, 16 apart, 24 from the sides: a card over four of them is 176 wide. */
const CARDS = [
  ['teapots', 'Teapots', 24],
  ['cups', 'Cups', 216],
  ['trays', 'Trays', 408],
] as const;

export const columns: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="shop" value="" style="container=1;collapsible=0;strokeColor=#c4c9d1;meguriColumns=12 16 24;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="608" height="320" as="geometry"/></mxCell><mxCell id="hero" value="New this week" style="${LOOK}fontSize=24;fontStyle=1;fillColor=#eaf3ec;strokeColor=none;" vertex="1" parent="shop"><mxGeometry x="24" y="24" width="560" height="120" as="geometry"/></mxCell>${CARDS.map(
    ([id, name, x]) =>
      `<mxCell id="${id}" value="${name}" style="${LOOK}fontStyle=1;fillColor=#f3f4f6;strokeColor=none;" vertex="1" parent="shop"><mxGeometry x="${String(x)}" y="168" width="176" height="128" as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
