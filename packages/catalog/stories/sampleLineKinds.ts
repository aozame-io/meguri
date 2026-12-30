import { readDrawio } from 'meguri/preact';

/** Each kind of line between two shapes of its own, with its name on the first. */
const KINDS: readonly (readonly [name: string, style: string])[] = [
  [
    'Between tables',
    'edgeStyle=entityRelationEdgeStyle;startArrow=ERmandOne;endArrow=ERoneToMany;endSize=10;startSize=10;',
  ],
  ['Isometric', 'edgeStyle=isometricEdgeStyle;elbow=vertical;endArrow=blockThin;'],
  [
    'With gaps',
    'edgeStyle=orthogonalEdgeStyle;sourcePerimeterSpacing=8;targetPerimeterSpacing=8;endArrow=openThin;endSize=10;',
  ],
  ['Two lines', 'shape=link;edgeStyle=orthogonalEdgeStyle;'],
  ['Broad arrow', 'shape=flexArrow;fillColor=#fff2cc;edgeStyle=orthogonalEdgeStyle;'],
  ['Pipe', 'shape=pipe;width=10;fillColor=#dae8fc;edgeStyle=orthogonalEdgeStyle;'],
  [
    'Wire',
    'shape=wire;strokeWidth=4;fillColor=#ffcc00;endArrow=none;edgeStyle=orthogonalEdgeStyle;',
  ],
  [
    'Color inside',
    'shape=filledEdge;strokeWidth=8;fillColor=#97d077;endArrow=none;edgeStyle=orthogonalEdgeStyle;',
  ],
  ['Lightning', 'shape=mxgraph.networks.comm_link_edge;fillColor=#fff2cc;endArrow=none;'],
  ['With a jolt', 'shape=mxgraph.lean_mapping.electronic_info_flow_edge;endArrow=none;'],
];
const cellsOf = ([name, style]: (typeof KINDS)[number], i: number): string => {
  const [x, y] = [(i % 4) * 230 + 20, Math.floor(i / 4) * 190 + 20];
  const box = (id: string, text: string, left: number, top: number): string =>
    `<mxCell id="${id}${String(i)}" value="${text}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="${String(left)}" y="${String(top)}" width="80" height="50" as="geometry"/></mxCell>`;
  const line = `<mxCell id="l${String(i)}" style="html=1;rounded=1;${style}" edge="1" parent="1" source="a${String(i)}" target="b${String(i)}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  // The slopes of an isometric line need shapes that lie more beside each other
  const down = name === 'Isometric' ? 0 : 100;
  return box('a', name, x, y) + box('b', '', x + 120, y + down) + line;
};

export const lineKinds = await readDrawio(
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${KINDS.map(cellsOf).join('')}</root></mxGraphModel>`,
);
