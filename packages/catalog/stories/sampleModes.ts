/** The same card twice, whose colors, words and badge go by styles that have another mode. */
import { readDrawio, type Diagram } from 'meguri/preact';

const STYLES = JSON.stringify({
  modes: [{ id: 'evening', name: 'Evening, in German' }],
  colors: [
    { id: 'paper', name: 'Paper', color: '#ffffff', modes: { evening: { color: '#1b2a41' } } },
    { id: 'ink', name: 'Ink', color: '#1b2a41', modes: { evening: { color: '#f4f1de' } } },
    { id: 'brand', name: 'Brand', color: '#1f5fbf', modes: { evening: { color: '#ffd166' } } },
    { id: 'on', name: 'On the brand', color: '#ffffff', modes: { evening: { color: '#1b2a41' } } },
  ],
  words: [
    {
      id: 'hello',
      name: 'Greeting',
      words: 'Good morning',
      modes: { evening: { words: 'Guten Abend' } },
    },
    {
      id: 'order',
      name: 'Button',
      words: 'Order breakfast',
      modes: { evening: { words: 'Abendessen bestellen' } },
    },
  ],
  switches: [{ id: 'early', name: 'Early bird', on: true, modes: { evening: { on: false } } }],
}).replaceAll('"', '&quot;');

const INK = 'fontColor=#1b2a41;meguriColor=ink;';
const cardAt = (id: string, x: number): string =>
  [
    [
      id,
      '1',
      '',
      `rounded=1;arcSize=6;container=1;collapsible=0;fillColor=#ffffff;strokeColor=#c4c9d1;meguriFill=paper;`,
      `x="${String(x)}" y="60" width="240" height="190"`,
    ],
    [
      `${id}-hello`,
      id,
      'Good morning',
      `text;strokeColor=none;fillColor=none;fontSize=22;fontStyle=1;align=left;${INK}meguriWords=hello;`,
      'x="20" y="44" width="200" height="34"',
    ],
    [
      `${id}-order`,
      id,
      'Order breakfast',
      'rounded=1;strokeColor=none;fontStyle=1;fillColor=#1f5fbf;fontColor=#ffffff;meguriFill=brand;meguriColor=on;meguriWords=order;',
      'x="20" y="120" width="200" height="44"',
    ],
    [
      `${id}-early`,
      id,
      '−10 % before 9',
      'rounded=1;arcSize=50;strokeColor=none;fillColor=#fde2e4;fontColor=#7f1d1d;fontSize=11;meguriShown=early;',
      'x="20" y="16" width="100" height="22"',
    ],
  ]
    .map(
      ([cell, parent, text, style, place]) =>
        `<mxCell id="${cell ?? ''}" value="${text ?? ''}" style="${style ?? ''}whiteSpace=wrap;html=1;" vertex="1" parent="${parent ?? ''}"><mxGeometry ${place ?? ''} as="geometry"/></mxCell>`,
    )
    .join('');

export const moded: Diagram = await readDrawio(
  `<mxfile><diagram id="m" name="Card"><mxGraphModel grid="1"><root><object id="0" label="" meguriStyles="${STYLES}"><mxCell/></object><mxCell id="1" parent="0"/>${cardAt('day', 40)}${cardAt('night', 310)}</root></mxGraphModel></diagram></mxfile>`,
);
