/** A card with corners and shadows of its own, for the diagram editor. */
import { readDrawio, type Diagram } from 'meguri/preact';

const WRAP = 'whiteSpace=wrap;html=1;';
const round = (radius: number): string =>
  `rounded=1;absoluteArcSize=1;arcSize=${String(radius * 2)};`;
const shadow = (color: string, opacity: number, y: number, blur: number): string =>
  `shadow=1;shadowColor=${color};shadowOpacity=${String(opacity)};shadowOffsetX=0;shadowOffsetY=${String(y)};shadowBlur=${String(blur)};`;

type Cell = readonly [id: string, text: string, style: string, place: string];
const CELLS: readonly Cell[] = [
  [
    'card',
    'Welcome back',
    `${round(16)}${shadow('#0f172a', 18, 8, 24)}strokeColor=none;verticalAlign=top;spacingTop=20;fontSize=18;fontStyle=1;`,
    'x="80" y="60" width="320" height="280"',
  ],
  [
    'mail',
    'Mail address',
    `${round(8)}strokeColor=#8b93a1;fontColor=#4a5160;align=left;spacingLeft=12;`,
    'x="104" y="128" width="272" height="40"',
  ],
  [
    'word',
    'Password',
    `${round(8)}strokeColor=#8b93a1;fontColor=#4a5160;align=left;spacingLeft=12;`,
    'x="104" y="184" width="272" height="40"',
  ],
  [
    'enter',
    'Sign in',
    `${round(999)}${shadow('#1f5fbf', 45, 4, 12)}fillColor=#1f5fbf;strokeColor=none;fontColor=#ffffff;fontStyle=1;`,
    'x="104" y="256" width="272" height="44"',
  ],
  [
    'note',
    'The usual shadow',
    `${round(4)}shadow=1;fillColor=#fff4c2;`,
    'x="440" y="60" width="140" height="80"',
  ],
];

export const notes: Diagram = await readDrawio(
  `<mxfile><diagram id="e" name="Card"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(
    ([id, text, style, place]) =>
      `<mxCell id="${id}" value="${text}" style="${style}${WRAP}" vertex="1" parent="1"><mxGeometry ${place} as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
