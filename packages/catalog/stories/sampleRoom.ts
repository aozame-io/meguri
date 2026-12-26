/** Cards with more to say than they have room for. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'rounded=1;absoluteArcSize=1;arcSize=16;whiteSpace=wrap;html=1;align=left;';
const PLACE = 'verticalAlign=top;spacing=14;fontSize=15;meguriLineHeight=1.5;strokeColor=none;';
const LONG =
  'The night bus leaves the old harbor at ten. It follows the coast, stops at every village with a light still on, and comes back at dawn.';
type Card = readonly [id: string, text: string, style: string, x: number, y: number];
const card = ([id, text, style, x, y]: Card): string =>
  `<mxCell id="${id}" value="${text}" style="${WRAP}${PLACE}${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="240" height="120" as="geometry"/></mxCell>`;
const CARDS: readonly Card[] = [
  ['small', LONG, 'fillColor=#dcefe0;fontSize=24;meguriLongText=shrink;', 40, 40],
  ['cut', LONG, 'fillColor=#fbe3b5;meguriLongText=cut;meguriMaxLines=2;', 300, 40],
  ['edges', LONG, 'fillColor=#dbe7fb;fontSize=12;meguriJustify=1;', 40, 180],
  [
    'case',
    'the night bus&lt;br&gt;ten in the evening',
    'fillColor=#f3dcec;meguriCase=title;meguriParagraphGap=12;fontStyle=4;meguriUnderline=wavy;',
    300,
    180,
  ],
];

export const room: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Bus"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CARDS.map(card).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
