/** A cherry that is the pattern of a jar, and a cloth that has dots yet. */
import { readDrawio, type Diagram } from 'meguri/preact';

const ellipse = (id: string, place: string, fill: string): string =>
  `<mxCell id="${id}" value="" style="ellipse;html=1;fillColor=${fill};strokeColor=none;" vertex="1" parent="cherry"><mxGeometry ${place} as="geometry"/></mxCell>`;
export const tiles: Diagram = await readDrawio(
  `<mxfile><diagram id="c" name="Cloth"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="cherry" value="" style="group;meguriName=Cherry;" vertex="1" connectable="0" parent="1"><mxGeometry x="80" y="60" width="70" height="80" as="geometry"/></mxCell>${ellipse('left', 'y="36" width="40" height="40"', '#ef476f')}${ellipse('right', 'x="34" y="44" width="36" height="36"', '#d90429')}<mxCell id="leaf" value="" style="ellipse;html=1;fillColor=#06d6a0;strokeColor=none;rotation=-30;" vertex="1" parent="cherry"><mxGeometry x="26" y="12" width="40" height="18" as="geometry"/></mxCell><mxCell id="jar" value="" style="ellipse;html=1;fillColor=#fff1e6;strokeColor=#d90429;strokeWidth=3;meguriPaints=shape z0.5 g12 d8 tcherry urows 0:#000000;" vertex="1" parent="1"><mxGeometry x="80" y="180" width="260" height="190" as="geometry"/></mxCell><mxCell id="cloth" value="" style="rounded=1;html=1;fillColor=#e8f7ff;strokeColor=#118ab2;strokeWidth=3;meguriPaints=dots g14 s4 0:#118ab2;" vertex="1" parent="1"><mxGeometry x="200" y="60" width="300" height="90" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
