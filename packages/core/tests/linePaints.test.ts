/** Lines between shapes with paints over their color, and as from a hand. */
import { expect, test } from 'bun:test';

import type { Border } from '../src/border';
import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { readDiagram, writeDiagram } from '../src/file/open';
import type { Diagram, Line } from '../src/model';
import { thingId } from './ids';
import { button, drawn, leads, screen } from './siteSamples';

const PAINTS: Border = {
  paints: [
    {
      as: 'linear',
      angle: 90,
      stops: [
        { at: 0, color: '#ff0000' },
        { at: 1, color: '#0000ff' },
      ],
    },
  ],
};
const lined = (border: Border, more: Partial<Line> = {}): Diagram => {
  const line = leads('a', 'b');
  return drawn(
    screen('One', 0),
    button('a', thingId('One'), 0),
    screen('Two', 400),
    button('b', thingId('Two'), 200),
    { ...line, look: { ...line.look, strokeWidth: 6, border }, ...more },
  );
};
const svgOf = (diagram: Diagram): string =>
  drawSvg(diagram, { measure: guessed, only: [thingId('a-b')] });

test('a gradient lies over the line and its arrow, and not over one that is a form of its own', () => {
  const svg = svgOf(lined(PAINTS));
  expect(svg).toContain('#ff0000');
  expect(svg).toContain('#0000ff');
  expect(svg.match(/<clipPath/gu)).toHaveLength(1);
  expect(svgOf(lined({}))).not.toContain('#ff0000');
  expect(svgOf(lined(PAINTS, { body: { as: 'pipe', width: 10 } }))).not.toContain('#ff0000');
});
test('a line can be thinner at its end, and has no pen then', () => {
  const widths: Border['widths'] = [
    [0, 1],
    [1, 0.2],
  ];
  const [plain, thin] = [{}, { widths }].map((border) => svgOf(lined(border)));
  expect(plain).toContain('stroke-width="6"');
  expect(thin).not.toBe(plain);
  expect(svgOf(lined({ ...PAINTS, widths }))).toContain('#ff0000');
});
test.each(['drawio', 'json'] as const)('files keep it: %s', async (format) => {
  const border: Border = { ...PAINTS, cap: 'round', waver: { far: 3, often: 20 } };
  const read = await readDiagram(writeDiagram(lined(border), format));
  const line = read.pages[0]?.things.find(({ kind }) => kind === 'line');
  expect(line?.kind === 'line' ? line.look.border : undefined).toEqual(border);
});
