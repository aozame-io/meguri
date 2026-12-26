import { readDrawio } from 'meguri/preact';

/** Who answers to whom, with everyone in one row as they came. */
const PEOPLE: readonly (readonly [name: string, over?: string])[] = [
  ['Mina'],
  ['Yui', 'Mina'],
  ['Sora', 'Mina'],
  ['Kai', 'Mina'],
  ['Aoi', 'Yui'],
  ['Ren', 'Yui'],
  ['Emi', 'Yui'],
  ['Leo', 'Sora'],
  ['Nao', 'Kai'],
  ['Jun', 'Kai'],
];
const boxes = PEOPLE.map(
  ([name], i) =>
    `<mxCell id="${name}" value="${name}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=${i === 0 ? '#dae8fc' : '#ffffff'};" vertex="1" parent="1"><mxGeometry x="${String((i % 5) * 110)}" y="${String(Math.floor(i / 5) * 90)}" width="90" height="40" as="geometry"/></mxCell>`,
);
const lines = PEOPLE.flatMap(([name, over]) =>
  over === undefined
    ? []
    : [
        `<mxCell id="${over}-${name}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;endArrow=none;html=1;" edge="1" parent="1" source="${over}" target="${name}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
      ],
);

export const people = await readDrawio(
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[...boxes, ...lines].join('')}</root></mxGraphModel>`,
);
