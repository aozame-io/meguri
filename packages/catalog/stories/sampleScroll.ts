/** A shop on a phone: its page goes on below, and a row of cards in it to the right. The title stays where it is, and so does the button for the cart. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const SCREEN = `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=48;strokeColor=#c4c9d1;meguriClip=1;verticalAlign=top;spacingTop=18;fontSize=18;fontStyle=1;${WRAP}`;
const FRAME = `container=1;collapsible=0;fillColor=none;strokeColor=none;meguriClip=1;${WRAP}`;
const CARD = `rounded=1;absoluteArcSize=1;arcSize=24;fontStyle=1;strokeColor=none;${WRAP}`;
type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const TEAS = [
  ['green', 'Green tea', '#dcefe0'],
  ['black', 'Black tea', '#f3ddd3'],
  ['mint', 'Mint tea', '#d8ecf3'],
  ['rose', 'Rose tea', '#f6dce6'],
] as const;
const POTS = ['Teapot', 'Iron kettle', 'Two cups', 'Tray', 'Gift box'] as const;

export const longPage: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Phone"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(['shop', '1'], 'Tea shop', SCREEN, [60, 40, 240, 400]),
    cell(['page', 'shop'], '', `${FRAME}meguriScroll=down;`, [0, 56, 240, 344]),
    cell(['row', 'page'], '', `${FRAME}meguriScroll=across;`, [0, 8, 240, 140]),
    ...TEAS.map(([id, name, color], i) =>
      cell([id, 'row'], name, `${CARD}fillColor=${color};`, [16 + i * 124, 0, 112, 140]),
    ),
    ...POTS.map((name, i) =>
      cell([`pot${String(i)}`, 'page'], name, `${CARD}fillColor=#f1f2f5;`, [
        16,
        164 + i * 76,
        208,
        64,
      ]),
    ),
    cell(
      ['cart', 'page'],
      'Cart',
      `ellipse;meguriStays=1;fillColor=#1e7a3c;strokeColor=none;fontColor=#ffffff;fontStyle=1;${WRAP}`,
      [172, 276, 56, 56],
    ),
    cell(['gift', '1'], 'Gift box', SCREEN, [420, 40, 240, 400]),
    `<mxCell id="open" style="html=1;edgeStyle=orthogonalEdgeStyle;meguriPassage=push 250;" edge="1" parent="1" source="pot4" target="gift"><mxGeometry relative="1" as="geometry"/></mxCell>`,
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
