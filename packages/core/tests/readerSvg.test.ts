/** An SVG file in the colors of whoever opens it. */
import { expect, test } from 'bun:test';

import { drawSvg } from '../src/draw/svg';
import { guessed } from '../src/draw/text';
import { readDrawio } from '../src/file/read';
import { cells, fileOf, PAIR } from './samples';

const diagram = await readDrawio(fileOf(cells(PAIR)));

test('for the reader, every program has the light colors, and a rule has the dark ones', () => {
  const svg = drawSvg(diagram, { measure: guessed, theme: 'reader' });
  const light = drawSvg(diagram, { measure: guessed });
  expect(svg).not.toContain('light-dark(');
  expect(svg).toContain('@media (prefers-color-scheme:dark){.meguri-d0{');
  const plain = svg.replace(/<style>.*?<\/style>/su, '').replaceAll(/ class="[^"]*"/gu, '');
  expect(plain).toBe(light);
});
