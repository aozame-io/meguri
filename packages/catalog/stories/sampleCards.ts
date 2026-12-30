/** Cards that are not as far apart from each other. */
import { readDrawio, type Diagram } from 'meguri/preact';

type Card = readonly [day: string, x: number];
const CARDS: readonly Card[] = [
  ['Monday', 40],
  ['Tuesday', 190],
  ['Wednesday', 310],
  ['Thursday', 490],
];
const drawn = (days: readonly Card[]): Promise<Diagram> =>
  readDrawio(
    `<mxfile><diagram id="p" name="Week"><mxGraphModel grid="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${days
      .map(
        ([day, x]) =>
          `<mxCell id="${day}" value="${day}" style="rounded=1;absoluteArcSize=1;arcSize=16;html=1;fillColor=#fff4d6;strokeColor=#d9a400;" vertex="1" parent="1"><mxGeometry x="${String(x)}" y="60" width="100" height="70" as="geometry"/></mxCell>`,
      )
      .join('')}</root></mxGraphModel></diagram></mxfile>`,
  );
export const cards = await drawn(CARDS);
/** The same week, earlier: one card came later, one was moved, and one is gone. */
export const cardsBefore = await drawn([
  ['Monday', 40],
  ['Tuesday', 160],
  ['Wednesday', 310],
  ['Sunday', 640],
]);
