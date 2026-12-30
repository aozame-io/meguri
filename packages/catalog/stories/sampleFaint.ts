/** Cards of which two have a text that is hard to read. */
import { readDrawio, type Diagram } from 'meguri/preact';

const card = (id: string, x: number, text: string, style: string): string =>
  `<mxCell id="${id}" value="${text}" style="rounded=1;html=1;fontSize=16;strokeColor=none;${style}" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="60" width="160" height="90" as="geometry"/></mxCell>`;
const CARDS = [
  card('save', 40, 'Save', 'fillColor=#1f5a37;fontColor=#ffffff;'),
  card('later', 220, 'Later', 'fillColor=#fff4d6;fontColor=#e0b030;'),
  card('off', 400, 'Not now', 'fillColor=#eef0f3;fontColor=#b4bac3;'),
];

export const faint: Diagram = await readDrawio(
  `<mxfile><diagram id="f" name="Cards"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CARDS.join('')}</root></mxGraphModel></diagram></mxfile>`,
);
