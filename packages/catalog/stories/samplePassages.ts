/** Three screens of a phone: one pushes the last away, and a question comes up over it from below. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const SCREEN = `container=1;collapsible=0;rounded=1;absoluteArcSize=1;arcSize=24;verticalAlign=top;spacingTop=16;fontStyle=1;fontSize=16;strokeColor=#c4c9d1;${WRAP}`;
const BUTTON = `rounded=1;absoluteArcSize=1;arcSize=16;fontStyle=1;${WRAP}`;
const FULL = `${BUTTON}fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;`;
const QUIET = `${BUTTON}fillColor=#eef2f9;strokeColor=none;fontColor=#1f5fbf;`;

type Place = readonly [x: number, y: number, width: number, height: number];
const cell = (
  [id, parent]: readonly [string, string],
  text: string,
  style: string,
  [x, y, width, height]: Place,
): string =>
  `<mxCell id="${id}" value="${text}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}" as="geometry"/></mxCell>`;
const move = (id: string, [from, to]: readonly [string, string], passage: string): string =>
  `<mxCell id="${id}" style="html=1;edgeStyle=orthogonalEdgeStyle;meguriPassage=${passage};" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`;

export const phone: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Phone"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${[
    cell(['list', '1'], 'Orders', SCREEN, [40, 40, 220, 380]),
    cell(['tea', 'list'], 'Green tea, 2 boxes', QUIET, [16, 60, 188, 56]),
    cell(['order', '1'], 'Green tea', SCREEN, [360, 40, 220, 380]),
    cell(['cancel', 'order'], 'Cancel the order', FULL, [16, 316, 188, 44]),
    cell(['ask', '1'], 'Cancel it for good?', SCREEN, [680, 240, 220, 180]),
    cell(['yes', 'ask'], 'Yes, cancel it', FULL, [16, 60, 188, 44]),
    cell(['no', 'ask'], 'Keep the order', QUIET, [16, 116, 188, 44]),
    move('open', ['tea', 'order'], 'push 300'),
    move('sheet', ['cancel', 'ask'], 'over 250 bottom'),
    move('keep', ['no', 'order'], 'fade 200'),
    move('done', ['yes', 'list'], 'fade 200'),
  ].join('')}</root></mxGraphModel></diagram></mxfile>`,
);
