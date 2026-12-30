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
/** All of it is rgb(200 100 40). */
const BROWN =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAEUlEQVR42mM4kaKBFTFQTwIAYdwqgRMvxcYAAAAASUVORK5CYII=';
export const DRAWINGS = {
  few: vertex('a', 'One', RED, box(0, 0)) + vertex('b', '', RED, box(100, 60)),
  white: vertex('a', '', 'fillColor=#ffffff;strokeColor=none;', box(0, 0)),
  many: MANY,
  /** White that takes its colors from the red below it, also in a frame, and a shadow without a blur. */
  mixed:
    vertex('a', '', RED, box(0, 0)) +
    vertex('b', '', 'fillColor=#ffffff;strokeColor=none;meguriMix=difference;', box(20, 0)) +
    vertex(
      'c',
      '',
      'fillColor=#0000ff;strokeColor=none;meguriEffects=shadow #00ff00 1 0 0 0 10;',
      box(100, 20),
    ) +
    vertex(
      'd',
      '',
      'fillColor=#0000ff;strokeColor=none;meguriEffects=inner #ffff00 1 0 0 0 5;',
      box(200, 20),
    ),
  /** On red: what is blurred up to an edge, a color that comes slowly, and a line on one side only. */
  soft:
    vertex('a', '', RED, 'x="0" y="0" width="300" height="100"') +
    vertex(
      'b',
      '',
      'strokeColor=none;fillColor=none;meguriEffects=backdrop 20;',
      'x="100" y="20" width="40" height="40"',
    ) +
    vertex(
      'c',
      '',
      'strokeColor=none;fillColor=none;meguriPaints=linear a180 0:#ffffff:0 1:#000000:1;',
      'x="160" y="20" width="40" height="40"',
    ) +
    vertex(
      'd',
      '',
      'fillColor=#ff0000;strokeColor=#0000ff;meguriLinePlace=inside;meguriLineSides=0 0 10 0;',
      'x="220" y="20" width="40" height="40"',
    ),
  /** Without its colors, and lighter with more contrast. */
  toned: ['color -1', 'light 0.2 contrast 0.5 warm -1']
    .map((tone, i) =>
      vertex(
        `t${String(i)}`,
        '',
        `shape=image;imageAspect=0;image=data:image/png,${BROWN};meguriTone=${tone};`,
        box(i * 100, 0),
      ),
    )
    .join(''),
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
