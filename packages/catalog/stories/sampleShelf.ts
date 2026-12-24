/** A screen of a phone with a row of cards and a round form that reach beyond it, and are cut off there. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const CARD = `rounded=1;absoluteArcSize=1;arcSize=24;fontStyle=1;strokeColor=none;${WRAP}`;
type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;

export const shelf: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Phone"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(
      ['home', '1'],
      '',
      `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=48;strokeColor=#c4c9d1;strokeWidth=2;meguriClip=1;${WRAP}`,
      [160, 40, 240, 400],
    ),
    cell(
      ['sun', 'home'],
      '',
      `ellipse;fillColor=#fbe3b5;strokeColor=none;${WRAP}`,
      [110, -80, 220, 220],
    ),
    cell(
      ['title', 'home'],
      'Tea for today',
      'text;html=1;fontSize=22;fontStyle=1;align=left;verticalAlign=middle;',
      [20, 110, 200, 36],
    ),
    cell(['green', 'home'], 'Green tea', `${CARD}fillColor=#dcefe0;`, [20, 190, 120, 160]),
    cell(['black', 'home'], 'Black tea', `${CARD}fillColor=#f3ddd3;`, [152, 190, 120, 160]),
    cell(['mint', 'home'], 'Mint tea', `${CARD}fillColor=#d8ecf3;`, [284, 190, 120, 160]),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
