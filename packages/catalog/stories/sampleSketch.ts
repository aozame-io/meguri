/** Notes about a shop as somebody draws them first: boxes with a few words, and lines between them. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Place = readonly [x: number, y: number, width: number, height: number];
const box = (id: string, text: string, style: string, [x, y, width, height]: Place): string =>
  `<mxCell id="${id}" value="${text}" style="html=1;whiteSpace=wrap;${style}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
const line = (from: string, to: string, text = ''): string =>
  `<mxCell id="${from}-${to}" value="${text}" style="html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const sketch: Diagram = await readDrawio(
  `<mxfile><diagram id="s" name="Shop"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    box(
      'customers',
      'customers&lt;br&gt;id bigint&lt;br&gt;mail text',
      'rounded=1;fillColor=#dae8fc;strokeColor=#6c8ebf;',
      [40, 60, 150, 80],
    ),
    box(
      'orders',
      'orders&lt;br&gt;id bigint&lt;br&gt;ordered date',
      'rounded=1;fillColor=#fff2cc;strokeColor=#d6b656;',
      [400, 60, 150, 80],
    ),
    box('items', 'items', 'ellipse;fillColor=#d5e8d4;strokeColor=#82b366;', [760, 60, 120, 80]),
    box('idea', 'Later: coupons?', 'shape=note;fillColor=#fff9b1;', [400, 300, 140, 70]),
    line('customers', 'orders'),
    line('orders', 'items', '1:N'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
