/** Lines that end side by side at a wide shape, for the diagram editor. */
import { readDrawio } from 'meguri/preact';

const NAMES = ['Shop', 'Search', 'Pay', 'Mail'] as const;
const cells = NAMES.map((name, i) => {
  const at = String(0.125 + i / 4);
  return `<mxCell id="${name}" value="${name}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="${String(45 + i * 130)}" y="240" width="90" height="50" as="geometry"/></mxCell>
    <mxCell id="to-${name}" style="edgeStyle=orthogonalEdgeStyle;html=1;exitX=${at};exitY=1;entryX=0.5;entryY=0;" edge="1" parent="1" source="gate" target="${name}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
});
const own = NAMES.map((_, i) => [0.125 + i / 4, 1]);

export const gateway = await readDrawio(
  `<mxfile><diagram id="g" name="Services"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="gate" value="Gateway" style="whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;points=${JSON.stringify(own)};" vertex="1" parent="1"><mxGeometry x="25" y="80" width="520" height="60" as="geometry"/></mxCell>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
