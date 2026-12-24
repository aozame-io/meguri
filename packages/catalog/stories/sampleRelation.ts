/** Two classes and what joins them, for the diagram editor: the line has a name, and gets a number at its ends. */
import { readDrawio } from 'meguri/preact';

const box = (id: string, x: number): string =>
  `<mxCell id="${id}" value="${id}" style="whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="120" width="140" height="60" as="geometry"/></mxCell>`;

export const relation = await readDrawio(
  `<mxfile><diagram id="r" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${box('Customer', 40)}${box('Order', 420)}<mxCell id="places" value="places" style="endArrow=open;endSize=10;html=1;" edge="1" parent="1" source="Customer" target="Order"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`,
);
