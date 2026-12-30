/** Two places with a curved way between them, which can draw itself. */
import { readDrawio, type Diagram } from 'meguri/preact';

export const journey: Diagram = await readDrawio(
  `<mxfile><diagram id="j" name="Journey"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="home" value="Home" style="ellipse;html=1;fillColor=#fde2b3;strokeColor=#b7791f;strokeWidth=3;" vertex="1" parent="1"><mxGeometry x="40" y="200" width="100" height="60" as="geometry"/></mxCell><mxCell id="sea" value="The sea" style="ellipse;html=1;fillColor=#bfe3f5;strokeColor=#2b6cb0;strokeWidth=3;" vertex="1" parent="1"><mxGeometry x="420" y="60" width="100" height="60" as="geometry"/></mxCell><mxCell id="way" style="html=1;curved=1;dashed=1;strokeColor=#c05621;strokeWidth=4;" edge="1" parent="1" source="home" target="sea"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="180" y="60"/><mxPoint x="340" y="260"/></Array></mxGeometry></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
