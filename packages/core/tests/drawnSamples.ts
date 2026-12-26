/** The drawings that the graphics card paints in the tests. */
import { vertex } from './samples';

const RED = 'fillColor=#ff0000;strokeColor=none;';
const box = (x: number, y: number): string =>
  `x="${String(x)}" y="${String(y)}" width="40" height="20"`;
/** So many that only those around the pointer are there for the browser. The first is red, and one has a link. */
const MANY = Array.from({ length: 400 }, (_, i) =>
  vertex(
    `m${String(i)}`,
    '',
    i === 0 ? RED : 'fillColor=#0000ff;strokeColor=none;',
    box((i % 20) * 60, Math.floor(i / 20) * 40),
  ),
).join('');
export const DRAWINGS = {
  few: vertex('a', 'One', RED, box(0, 0)) + vertex('b', '', RED, box(100, 60)),
  white: vertex('a', '', 'fillColor=#ffffff;strokeColor=none;', box(0, 0)),
  many: MANY,
  flow: ['buy', 'look']
    .map(
      (way, i) =>
        `<object id="${way}" label="" scenarios="${way}"><mxCell style="${RED}" vertex="1" parent="1"><mxGeometry ${box(i * 100, 0)} as="geometry"/></mxCell></object>`,
    )
    .join(''),
  letters: Array.from({ length: 24 }, (_, i) =>
    vertex(
      `l${String(i)}`,
      '█',
      'text;strokeColor=none;fillColor=none;fontColor=#ff0000;fontSize=700;',
      `x="${String(i * 1000)}" y="0" width="700" height="700"`,
    ),
  ).join(''),
};
