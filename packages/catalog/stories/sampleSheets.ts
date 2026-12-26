/** A drawing on two sheets of paper, and the frame that another page puts behind it, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const A4 = 'grid="1" page="1" pageScale="1" pageWidth="827" pageHeight="1169"';
const shape = (id: string, text: string, style: string, box: readonly number[]): string => {
  const [x, y, width, height] = box.map(String);
  return `<mxCell id="${id}" value="${text}" style="html=1;whiteSpace=wrap;${style}" vertex="1" parent="1"><mxGeometry x="${x ?? ''}" y="${y ?? ''}" width="${width ?? ''}" height="${height ?? ''}" as="geometry"/></mxCell>`;
};
const line = (from: string, to: string): string =>
  `<mxCell id="${from}-${to}" value="" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
const STEP = 'rounded=1;fillColor=#e3f3e8;strokeColor=#2f7a4d;';
const page = (id: string, name: string, attrs: string, inside: readonly string[]): string =>
  `<diagram id="${id}" name="${name}"><mxGraphModel ${attrs}><root><mxCell id="0"/><mxCell id="1" parent="0"/>${inside.join('')}</root></mxGraphModel></diagram>`;

export const onSheets: Diagram = await readDrawio(
  `<mxfile>${page(
    'plan',
    'Plan',
    `${A4} backgroundImage="{&quot;src&quot;:&quot;data:page/id,frame&quot;}"`,
    [
      shape('sow', 'Sow the seeds', STEP, [120, 220, 180, 80]),
      shape('water', 'Water every day', STEP, [460, 220, 180, 80]),
      shape('move', 'Move them outside', STEP, [980, 220, 180, 80]),
      shape('harvest', 'Harvest', STEP, [1300, 220, 180, 80]),
      line('sow', 'water'),
      line('water', 'move'),
      line('move', 'harvest'),
    ],
  )}${page('frame', 'Frame', A4, [
    shape('border', '', 'fillColor=none;strokeColor=#8a8f98;', [40, 40, 1574, 1089]),
    shape('title', 'Greenhouse, spring', 'text;fontSize=28;align=left;', [70, 60, 500, 60]),
  ])}</mxfile>`,
);
