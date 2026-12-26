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

export const effects: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Effects"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CELLS.map(cell).join('')}${LIGHTS.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
