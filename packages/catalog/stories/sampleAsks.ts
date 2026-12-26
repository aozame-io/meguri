/** A card that says what its copies can change, with two copies, and the icons that it can have. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [id: string, parent: string, text: string, style: string, place: string];
const TEXT = 'text;strokeColor=none;fillColor=none;align=left;verticalAlign=middle;';
const iconAt = (id: string, sign: string, name: string, x: number): Cell => [
  id,
  '1',
  sign,
  `ellipse;strokeColor=none;fillColor=#fde68a;fontSize=22;fontColor=#1f2937;meguriComponent=1;meguriName=${name};`,
  `x="${String(x)}" y="40" width="44" height="44"`,
];
const partsOf = (id: string, parent: string, isMain: boolean): Cell[] => {
  const link = (of: string): string => (isMain ? '' : `meguriCopyOf=${of};`);
  const ask = (text: string): string => (isMain ? text : '');
  return [
    [
      `${id}-title`,
      parent,
      'Name of the tea',
      `${TEXT}fontSize=16;fontStyle=1;${ask('meguriAskWords=Name;')}${link('card-title')}`,
      'x="72" y="20" width="150" height="24"',
    ],
    [
      `${id}-badge`,
      parent,
      'New',
      `rounded=1;arcSize=50;strokeColor=none;fillColor=#b42318;fontColor=#ffffff;fontSize=11;${ask('meguriAskShown=New%20on%20the%20list;')}${link('card-badge')}`,
      'x="72" y="48" width="44" height="18"',
    ],
    [
      `${id}-icon`,
      parent,
      '☕',
      `ellipse;strokeColor=none;fillColor=#fde68a;fontSize=22;fontColor=#1f2937;${ask('meguriAskSwap=Picture;')}meguriCopyOf=${isMain ? 'cup' : 'card-icon'};`,
      'x="16" y="20" width="44" height="44"',
    ],
  ];
};
const cardAt = (id: string, x: number, y: number, more: string): Cell => [
  id,
  '1',
  '',
  `rounded=1;arcSize=10;container=1;collapsible=0;fillColor=#ffffff;strokeColor=#c4c9d1;${more}`,
  `x="${String(x)}" y="${String(y)}" width="240" height="84"`,
];
const CELLS: readonly Cell[] = [
  iconAt('cup', '☕', 'Cup', 40),
  iconAt('leaf', '🍃', 'Leaf', 100),
  cardAt(
    'card',
    40,
    120,
    'meguriComponent=1;meguriName=Tea;meguriNote=One%20tea%20of%20the%20shop.%20Two%20words%20are%20enough%20for%20its%20name.;',
  ),
  ...partsOf('card', 'card', true),
  cardAt('first', 320, 60, 'meguriCopyOf=card;'),
  ...partsOf('first', 'first', false),
  cardAt('second', 320, 170, 'meguriCopyOf=card;'),
  ...partsOf('second', 'second', false),
];
export const asking: Diagram = await readDrawio(
  `<mxfile><diagram id="a" name="Teas"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, parent, text, style, place]) =>
      `<mxCell id="${id}" value="${text}" style="${style}whiteSpace=wrap;html=1;" vertex="1" parent="${parent}"><mxGeometry ${place} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
