/** Cards that are not as far apart from each other. */
import { readDrawio, type Diagram } from 'meguri/preact';

const CARDS = [
  ['Monday', 40],
  ['Tuesday', 190],
  ['Wednesday', 310],
  ['Thursday', 490],
] as const;
export const cards: Diagram = await readDrawio(
  `<mxfile><diagram id="p" name="Week"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${CARDS.map(
    ([day, x]) =>
      `<mxCell id="${day}" value="${day}" style="rounded=1;absoluteArcSize=1;arcSize=16;html=1;fillColor=#fff4d6;strokeColor=#d9a400;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="60" width="100" height="70" as="geometry"/></mxCell>`,
  ).join('')}</root></mxGraphModel></diagram></mxfile>`,
);
