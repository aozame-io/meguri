/** A title in large letters, which can become a shape. */
import { readDrawio, type Diagram } from 'meguri/preact';

export const poster: Diagram = await readDrawio(
  `<mxfile><diagram id="l" name="Poster"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="title" value="Café &amp;amp; Bread" style="text;html=1;align=center;verticalAlign=middle;fontColor=#bc4749;fontSize=72;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="40" y="60" width="520" height="110" as="geometry"/></mxCell><mxCell id="sub" value="珈琲とパン" style="rounded=1;html=1;fillColor=#386641;strokeColor=none;fontColor=#f2e8cf;fontSize=36;" vertex="1" parent="1"><mxGeometry x="180" y="190" width="240" height="70" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
