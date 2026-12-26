/** An app with two tabs. The screens of the shop are in a section, and those of the orders are not yet. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, parent: string, text: string, style: string, box: string];
const at = (x: number, y: number, width: number, height: number): string =>
  `x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"`;
const SCREEN =
  'container=1;collapsible=0;meguriClip=1;rounded=1;absoluteArcSize=1;arcSize=24;strokeColor=#c4c9d1;';
const BUTTON =
  'rounded=1;absoluteArcSize=1;arcSize=12;fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;';
const CARD = 'rounded=1;absoluteArcSize=1;arcSize=12;fillColor=#eef2f8;strokeColor=none;';
const TAB = 'fillColor=#ffffff;strokeColor=#c4c9d1;fontColor=#1b2a41;';
const screen = (
  [id, name]: readonly [string, string],
  [parent, x, y]: readonly [string, number, number],
  [title, action]: readonly [string, string],
): Cell[] => [
  [id, parent, '', `${SCREEN}meguriTitle=${name};`, at(x, y, 200, 320)],
  [`${id}-title`, id, title, 'text;fontSize=18;fontStyle=1;align=left;', at(20, 20, 160, 28)],
  [`${id}-card`, id, '', CARD, at(20, 60, 160, 120)],
  [`${id}-go`, id, action, BUTTON, at(20, 196, 160, 36)],
  [`${id}-shop`, id, 'Shop', TAB, at(0, 280, 100, 40)],
  [`${id}-orders`, id, 'Orders', TAB, at(100, 280, 100, 40)],
];
const SECTION =
  'container=1;meguriSection=1;fillColor=#f3f5f8;strokeColor=#c5ccd6;fontSize=20;fontStyle=1;align=left;verticalAlign=top;spacingTop=10;spacingLeft=36;';
const cells: readonly Cell[] = [
  ['shop', '1', 'Shop', SECTION, at(40, 40, 560, 460)],
  ...screen(['teas', 'Teas'], ['shop', 40, 100], ['Teas', 'See the first']),
  ...screen(['tea', 'One tea'], ['shop', 320, 100], ['Green tea', 'Order it']),
  ...screen(['orders', 'Orders'], ['1', 720, 140], ['Orders', 'See the last']),
  ...screen(['order', 'One order'], ['1', 1000, 140], ['Order 12', 'Send it again']),
];
const lines = [
  ['teas-go', 'tea'],
  ['orders-go', 'order'],
  ['orders-shop', 'shop'],
  ['tea-orders', 'orders'],
];
export const sectioned: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="App"><mxGraphModel grid="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells
    .map(
      ([id, parent, text, style, box]) =>
        `<mxCell id="${id}" value="${text}" style="html=1;${style}" vertex="1" parent="${parent}"><mxGeometry ${box} as="geometry"/></mxCell>`,
    )
    .join('')}${lines
    .map(
      ([from = '', to = '']) =>
        `<mxCell id="${from}-${to}" style="edgeStyle=orthogonalEdgeStyle;html=1;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`,
    )
    .join('')}</root></mxGraphModel></diagram></mxfile>`,
);
