/** A screen that can be pulled wide and high: each thing on it is held to the sides that it belongs to. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const TEXT = `text;fillColor=none;strokeColor=none;spacing=0;${WRAP}`;
const SCREEN = `rounded=1;arcSize=4;container=1;collapsible=0;strokeColor=#c4c9d1;${WRAP}`;
const FIELD = `rounded=1;arcSize=16;align=left;spacingLeft=12;strokeColor=#8b93a1;fontColor=#4a5160;${WRAP}`;
const BUTTON = `rounded=1;arcSize=16;fontStyle=1;fillColor=#1f5fbf;strokeColor=#1f5fbf;fontColor=#ffffff;${WRAP}`;
const [RIGHT, WIDE, LOW] = ['X=end', 'X=both', 'Y=end'].map((side) => `meguriAnchor${side};`);

const cell = (
  id: string,
  text: string,
  style: string,
  [x, y, width, height]: readonly [number, number, number, number],
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${id === 'screen' ? '1' : 'screen'}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;

export const search: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Search"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell('screen', '', SCREEN, [40, 40, 320, 360]),
    cell('title', 'Search', `${TEXT}align=left;fontSize=18;fontStyle=1;`, [20, 20, 120, 24]),
    cell(
      'close',
      'Close',
      `${TEXT}align=right;fontColor=#1f5fbf;${RIGHT ?? ''}`,
      [240, 20, 60, 24],
    ),
    cell('field', 'Tea, cups, trays', `${FIELD}${WIDE ?? ''}`, [20, 64, 280, 40]),
    cell(
      'hint',
      'Nothing yet',
      `${TEXT}align=center;fontColor=#4a5160;meguriAnchorX=center;meguriAnchorY=center;`,
      [100, 180, 120, 24],
    ),
    cell('go', 'Search', `${BUTTON}${WIDE ?? ''}${LOW ?? ''}`, [20, 300, 280, 40]),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
