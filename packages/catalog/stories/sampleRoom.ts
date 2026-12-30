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

const drawing = (name: string, cards: readonly Card[]): Promise<Diagram> =>
  readDrawio(
    `<mxfile><diagram id="p" name="${name}"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cards.map(card).join('')}</root></mxGraphModel></diagram></mxfile>`,
  );
export const room: Diagram = await drawing('Bus', CARDS);
/** Letters set with care: lines of like length, an indent, a line of its own under them, and figures below each other. */
export const setLetters: Diagram = await drawing('Type', [
  [
    'even',
    'The night bus leaves the old harbor',
    'fillColor=#dcefe0;fontSize=22;meguriEvenLines=1;align=center;meguriWeight=300;',
    40,
    40,
  ],
  [
    'indent',
    'It follows the coast and stops at every village.&lt;br&gt;It comes back at dawn, with nobody on it.',
    'fillColor=#fbe3b5;meguriFirstIndent=24;',
    300,
    40,
  ],
  [
    'under',
    'Ten in the evening',
    'fillColor=#dbe7fb;fontSize=20;fontStyle=4;meguriUnderlineThick=5;meguriUnderlineBelow=3;meguriUnderlineColor=#e07a5f;meguriTrim=1;',
    40,
    180,
  ],
  [
    'figures',
    'From 10:41&lt;br&gt;Until 21:17',
    'fillColor=#f3dcec;fontSize=26;fontFamily=Carlito;meguriLetterForms=tnum;',
    300,
    180,
  ],
]);
