/** A petal that can become a flower, and a dot that is drawn in rows already. */
import { readDrawio, type Diagram } from 'meguri/preact';

export const repeats: Diagram = await readDrawio(
  `<mxfile><diagram id="r" name="Poster"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="petal" value="" style="ellipse;html=1;fillColor=#ef476f;strokeColor=none;opacity=70;" vertex="1" parent="1"><mxGeometry x="260" y="40" width="50" height="120" as="geometry"/></mxCell><mxCell id="dot" value="" style="ellipse;html=1;fillColor=#118ab2;strokeColor=none;meguriRepeat=rows 6 5 14 14 0 1;" vertex="1" parent="1"><mxGeometry x="470" y="60" width="24" height="24" as="geometry"/></mxCell><mxCell id="square" value="" style="rounded=0;html=1;fillColor=none;strokeColor=#06d6a0;strokeWidth=2;meguriRepeat=rows 14 1 -60 0 6 0.92;" vertex="1" parent="1"><mxGeometry x="470" y="270" width="80" height="80" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
