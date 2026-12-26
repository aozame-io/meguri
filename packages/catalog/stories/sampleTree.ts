import { readDrawio } from 'meguri/preact';

/** The beginning of a tree: a goal with two parts. */
export const tree = await readDrawio(
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    ['goal', 'Release', '#dae8fc', 'x="80" y="0"'],
    ['plan', 'Plan', '#ffffff', 'x="0" y="100"'],
    ['build', 'Build', '#ffffff', 'x="130" y="100"'],
  ]
    .map(
      ([id, name, fill, place]) =>
        `<mxCell id="${id}" value="${name}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=${fill};" vertex="1" parent="1"><mxGeometry ${place} width="110" height="40" as="geometry"/></mxCell>`,
    )
    .join('')}${['plan', 'build']
    .map(
      (id) =>
        `<mxCell id="to-${id}" style="edgeStyle=orthogonalEdgeStyle;endArrow=none;exitX=0.5;exitY=1;entryX=0.5;entryY=0;html=1;" edge="1" parent="1" source="goal" target="${id}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
    )
    .join('')}</root></mxGraphModel>`,
);
