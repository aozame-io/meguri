/** Cards with shadows, a blur, grain and colors that mix. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Cell = readonly [text: string, style: string];
const ROUND = 'rounded=1;absoluteArcSize=1;arcSize=36;strokeColor=none;';
const CELLS: readonly Cell[] = [
  ['Two', `${ROUND}meguriEffects=shadow #7b61ff 0.45 -8 8 16 0|shadow #ff5f6d 0.45 8 -4 16 0;`],
  ['Wide', `${ROUND}meguriEffects=shadow #3a86ff 1 0 0 0 4|shadow #ffd166 1 0 0 0 9;`],
  ['Pressed', `${ROUND}fillColor=#e0e7ff;meguriEffects=inner #1b263b 0.6 0 6 12 0;`],
  ['Soft', `${ROUND}fillColor=#2ec4b6;meguriEffects=blur 10;`],
  ['Grain', `${ROUND}fillColor=#ffe8d6;meguriPaints=grain g5 s1.5 0:#cb997e;`],
  ['Last', ROUND],
];
const cell = ([text, style]: Cell, i: number): string =>
  `<mxCell id="${text}" value="${text}" style="html=1;fillColor=#ffffff;fontSize=14;${style}" vertex="1" parent="1"><mxGeometry x="${String(40 + (i % 3) * 150)}" y="${String(40 + Math.floor(i / 3) * 130)}" width="120" height="90" as="geometry"/></mxCell>`;
/** Three lights that make white where they meet. */
const LIGHTS = [
  ['#ff0000', 520, 60],
  ['#00ff00', 560, 130],
  ['#0000ff', 480, 130],
].map(
  ([color, x, y], i) =>
    `<mxCell id="light${String(i)}" value="" style="ellipse;html=1;strokeColor=none;fillColor=${String(color)};meguriMix=screen;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="${String(y)}" width="120" height="120" as="geometry"/></mxCell>`,
);

/** Cards that things are seen through, over a picture of the sun and the hills. */
const DAWN = 'linear a200 0:#ffb703 0.5:#ff5f6d 1:#3a0ca3';
const SEEN: readonly (readonly [string, string, number, number, number, number])[] = [
  ['', `strokeColor=none;meguriPaints=${DAWN}|lines g24 s2 a20 o0.5 0:#ffffff;`, 40, 40, 480, 330],
  ['', 'ellipse;strokeColor=none;fillColor=#ffe8a3;', 180, 90, 150, 150],
  [
    'Frosted',
    `${ROUND}fillColor=none;meguriPaints=color 0:#ffffff:0.3;meguriEffects=backdrop 16;`,
    70,
    70,
    150,
    110,
  ],
  [
    'Down',
    `${ROUND}fillColor=none;meguriPaints=color 0:#ffffff:0.1;meguriEffects=backdrop 0 24 180;`,
    70,
    210,
    150,
    130,
  ],
  [
    'Glass',
    'ellipse;strokeColor=none;fillColor=none;meguriEffects=glass 2 0.8 40 315 0.8;',
    260,
    170,
    160,
    160,
  ],
  ['Rough', 'strokeColor=none;fillColor=#ffffff;meguriEffects=texture 5 3;', 390, 70, 110, 80],
  ['Last', `${ROUND}fillColor=#ffffff;`, 540, 80, 120, 90],
  [
    'Grain',
    `${ROUND}fillColor=#fdf0d5;meguriPaints=grain g5 s2 0:#e63946 0.5:#2a9d8f 1:#457b9d;`,
    540,
    200,
    120,
    90,
  ],
  [
    'Fades',
    `${ROUND}fillColor=#457b9d;fontColor=#ffffff;meguriEffects=blur 0 16 90;`,
    540,
    310,
    120,
    60,
  ],
];
const through = ([text, style, ...box]: (typeof SEEN)[number], i: number): string =>
  `<mxCell id="seen${String(i)}" value="${text}" style="html=1;fontSize=14;${style}" vertex="1" parent="1"><mxGeometry x="${String(box[0])}" y="${String(box[1])}" width="${String(box[2])}" height="${String(box[3])}" as="geometry"/></mxCell>`;
export const seenThrough: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Glass"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${SEEN.map(through).join('')}</root></mxGraphModel></diagram></mxfile>`,
);

export const effects: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Effects"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(cell).join('')}${LIGHTS.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
