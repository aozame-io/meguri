/** Cards that have the room in them and their corners from styles, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const STYLES = JSON.stringify({
  colors: [{ id: 'brand', name: 'Brand', color: '#1f5fbf' }],
  lengths: [
    { id: 'space', name: 'Space', length: 16 },
    { id: 'corner', name: 'Corner', length: 12 },
  ],
}).replaceAll('"', '&quot;');

const HOLDS =
  'container=1;collapsible=0;meguriWidth=fixed;meguriHeight=content;meguriStack=column;';
const ROUND = 'rounded=1;absoluteArcSize=1;arcSize=24;meguriRadiusStyle=corner;';
const CARD = `${HOLDS}${ROUND}strokeColor=#c4c9d1;meguriGap=16;meguriPadding=16 16 16 16;meguriGapStyle=space;meguriAcrossStyle=space;meguriDownStyle=space;`;
const TEXT =
  'text;fillColor=none;strokeColor=none;align=left;verticalAlign=top;spacing=0;meguriWidth=fill;';
const BUTTON = `${ROUND}fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;fontStyle=1;meguriFill=brand;meguriWidth=fill;`;

type Box = readonly [x: number, y: number, width: number, height: number];
const cell = (id: string, parent: string, text: string, style: string, box: Box): string => {
  const [x, y, width, height] = box.map(String);
  return `<mxCell id="${id}" value="${text}" style="${style}whiteSpace=wrap;html=1;" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/></mxCell>`;
};
const ROOMS = [
  ['garden', 'Garden room', 'Two beds, and a door to the garden.'],
  ['attic', 'Attic room', 'One bed under the roof, with a view.'],
  ['lake', 'Lake room', 'Four beds, for a family or friends.'],
] as const;

export const rooms: Diagram = await readDrawio(
  `<mxfile><diagram id="r" name="Rooms"><mxGraphModel grid="1"><root><object id="0" label="" meguriStyles="${STYLES}"><mxCell/></object><mxCell id="1" parent="0"/>${ROOMS.flatMap(
    ([id, name, about], i) => [
      cell(id, '1', '', CARD, [40 + i * 216, 40, 200, 164]),
      cell(`${id}-name`, id, name, `${TEXT}fontSize=16;fontStyle=1;`, [16, 16, 168, 24]),
      cell(`${id}-about`, id, about, `${TEXT}fontSize=13;`, [16, 56, 168, 40]),
      cell(`${id}-book`, id, 'Book', BUTTON, [16, 112, 168, 36]),
    ],
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
