/** Styles, for the diagram editor: a color and a text that the parts of a small site share. */
import { readDrawio, type Diagram, type Thing } from 'meguri/preact';

const STYLES = JSON.stringify({
  colors: [
    { id: 'brand', name: 'Brand', color: '#1e7a3c', dark: '#f2b84b' },
    { id: 'soft', name: 'Soft', color: '#d8f0dc', dark: '#33291a' },
  ],
  texts: [{ id: 'heading', name: 'Heading', size: 18, family: 'Helvetica', bold: true }],
}).replaceAll('"', '&quot;');

const HEADING = 'fontSize=18;fontStyle=1;meguriText=heading;';
const WRAP = 'whiteSpace=wrap;html=1;';
type Cell = readonly [id: string, text: string, style: string, place: string];
const CELLS: readonly Cell[] = [
  [
    'bar',
    'Green grocer',
    `${HEADING}fillColor=light-dark(#1e7a3c,#f2b84b);strokeColor=none;fontColor=#ffffff;meguriFill=brand;`,
    'x="40" y="40" width="480" height="56"',
  ],
  ...['Fruit', 'Vegetables', 'Herbs'].map((text, i): Cell => [
    `card-${String(i + 1)}`,
    text,
    `${HEADING}rounded=1;fillColor=light-dark(#d8f0dc,#33291a);strokeColor=light-dark(#1e7a3c,#f2b84b);meguriFill=soft;meguriStroke=brand;`,
    `x="${String(40 + i * 165)}" y="120" width="150" height="90"`,
  ]),
  [
    'order',
    'Order now',
    'rounded=1;fillColor=light-dark(#1e7a3c,#f2b84b);strokeColor=none;fontColor=#ffffff;meguriFill=brand;',
    'x="205" y="240" width="150" height="40"',
  ],
];

export const shop: Diagram = await readDrawio(
  `<mxfile><diagram id="s" name="Shop"><mxGraphModel grid="1"><root><object id="0" label="" meguriStyles="${STYLES}"><mxCell/></object><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, text, style, place]) =>
      `<mxCell id="${id}" value="${text}" style="${style}${WRAP}" vertex="1" parent="1"><mxGeometry ${place} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);

/** The same with two cards that nobody has given the styles to. */
const OWN_WAY = new Set(['card-2', 'card-3']);
const [page] = shop.pages;
if (page === undefined) throw new Error('the sample has no page');
const things = page.things.map((thing): Thing =>
  thing.kind === 'shape' && OWN_WAY.has(thing.id)
    ? {
        ...thing,
        styled: undefined,
        look: { ...thing.look, fill: '#dcf0de', stroke: '#207a40' },
      }
    : thing,
);
export const strays: Diagram = { ...shop, pages: [{ ...page, things }] };
