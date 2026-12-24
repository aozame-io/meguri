/** Frames with auto layout, for the diagram editor: a card with buttons, as large as what is written in it. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, parent: string, text: string, style: string];
const HUG = 'meguriWidth=content;meguriHeight=content;';
const TEXT = 'text;fillColor=none;strokeColor=none;align=left;spacing=0;meguriHeight=content;';
const FRAME = `container=1;collapsible=0;rounded=1;arcSize=6;${HUG}meguriAlign=start;meguriAlong=start;`;
const INSET = 'spacing=0;spacingTop=8;spacingBottom=8;spacingLeft=16;spacingRight=16;';
const BUTTON = `rounded=1;fontStyle=1;${INSET}${HUG}`;

const CELLS: readonly Cell[] = [
  [
    'card',
    '1',
    '',
    `${FRAME}strokeColor=#c4c9d1;meguriStack=column;meguriGap=12;meguriPadding=24 24 24 24;`,
  ],
  ['title', 'card', 'Your order is on its way', `${TEXT}fontSize=20;fontStyle=1;${HUG}`],
  [
    'text',
    'card',
    'We packed it this morning. It comes tomorrow between nine and twelve.',
    `${TEXT}fontSize=14;fontColor=#4a5160;meguriWidth=fill;`,
  ],
  [
    'buttons',
    'card',
    '',
    `${FRAME}fillColor=none;strokeColor=none;meguriStack=row;meguriGap=8;meguriPadding=8 0 0 0;`,
  ],
  [
    'follow',
    'buttons',
    'Follow the parcel',
    `${BUTTON}fillColor=#1f5fbf;strokeColor=#1f5fbf;fontColor=#ffffff;`,
  ],
  ['change', 'buttons', 'Change the day', `${BUTTON}strokeColor=#1f5fbf;fontColor=#1f5fbf;`],
];
/** Where each was when the drawing was saved. */
const PLACES: Readonly<Record<string, string>> = {
  card: 'x="60" y="40" width="309" height="169"',
  title: 'x="24" y="24" width="226" height="24"',
  text: 'x="24" y="60" width="261" height="34"',
  buttons: 'x="24" y="106" width="261" height="39"',
  follow: 'x="0" y="8" width="131" height="31"',
  change: 'x="139" y="8" width="122" height="31"',
};

export const card: Diagram = await readDrawio(
  `<mxfile><diagram id="c" name="Card"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, parent, text, style]) =>
      `<mxCell id="${id}" value="${text}" style="${style}whiteSpace=wrap;html=1;" vertex="1" parent="${parent}"><mxGeometry ${PLACES[id] ?? ''} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
